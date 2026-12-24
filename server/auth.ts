import { emailTemplate, mailLanguage } from './emailTemplates.js'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { fromNodeHeaders } from 'better-auth/node'
import { mailTransport } from './mail.js'
import { z } from 'zod'
import { and, eq, lt } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { Database } from './db.js'
import type { Config } from './config.js'
import { account, user, session, verification } from './schema.js'

const email = z.string().trim().toLowerCase().pipe(z.email())
const password = z.string().min(8).max(128)
const credentials = z.strictObject({ email, password })
const address = z.strictObject({ email })
const token = z.string().min(1).max(2048)
const routes = {
  'sign-up/email': credentials,
  'sign-in/email': credentials,
  'request-password-reset': address,
  'send-verification-email': address,
  'reset-password': z.strictObject({ token, newPassword: password }),
  'verify-email': z.strictObject({ token }),
  'sign-out': z.strictObject({}),
}
export function accounts(app: FastifyInstance, db: Database, config: Config) {
  const { testers, origin, smtp, secure } = config
  const transport = mailTransport(config)
  async function send(to: string, token: string, reset: boolean, request?: Request) {
    if (!testers.has(to) || !smtp || !transport) return
    const path = reset ? 'reset-password' : 'verify-email'
    try {
      await transport.sendMail({
        from: { name: 'Globemory', address: smtp.from },
        to,
        ...emailTemplate(
          origin,
          path,
          token,
          mailLanguage(request?.headers.get('accept-language') ?? undefined),
        ),
      })
    } catch {
      app.log.error({ operation: path }, 'SMTP delivery failed')
    }
  }
  const auth = betterAuth({
    baseURL: origin,
    secret: config.secret,
    trustedOrigins: [origin],
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: { user, session, account, verification },
      transaction: true,
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 1800,
      sendResetPassword: async ({ user, token }, request) => {
        void send(user.email, token, true, request)
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      expiresIn: 3600,
      sendVerificationEmail: async ({ user, token }, request) => {
        void send(user.email, token, false, request)
      },
    },
    session: { cookieCache: { enabled: false }, disableSessionRefresh: true },
    advanced: {
      useSecureCookies: secure,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure },
      ipAddress: { ipAddressHeaders: ['x-real-ip'] },
    },
    logger: { disabled: true },
    rateLimit: { enabled: false },
  })
  // Sessions hold the IP address and browser name. The privacy policy promises
  // to remove them within an hour of expiry, together with expired tokens.
  async function purge() {
    try {
      await db.delete(session).where(lt(session.expiresAt, new Date()))
      await db.delete(verification).where(lt(verification.expiresAt, new Date()))
    } catch {
      app.log.error('Expired session cleanup failed')
    }
  }
  let purger: NodeJS.Timeout | undefined
  app.addHook('onReady', async () => {
    await purge()
    purger = setInterval(() => void purge(), 60 * 60 * 1000)
    purger.unref()
  })
  app.addHook('onClose', async () => clearInterval(purger))
  async function current(req: FastifyRequest) {
    const data = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) })
    if (!data?.user.emailVerified || !testers.has(data.user.email)) return null
    return { id: data.user.id, email: data.user.email }
  }
  app.get('/api/auth/get-session', async (req) => ({ user: await current(req) }))
  const limit = {
    rateLimit: { max: secure ? 12 : 150, timeWindow: '1 minute', groupId: 'accounts' },
  }
  // Permanent deletion requires the current password, even in a fresh session.
  // Deleting the user row cascades to sessions, credentials and every journal
  // table. The photos trigger queues each stored file for the cleanup worker.
  app.post('/api/auth/delete-account', { config: limit }, async (req, reply) => {
    const viewer = await current(req)
    if (!viewer) return reply.code(401).send({ code: 'SIGN_IN_REQUIRED' })
    const body = z.strictObject({ password: z.string().min(1).max(128) }).parse(req.body)
    const context = await auth.$context
    const [credential] = await db
      .select({ hash: account.password })
      .from(account)
      .where(and(eq(account.userId, viewer.id), eq(account.providerId, 'credential')))
    if (
      !credential?.hash ||
      !(await context.password.verify({ hash: credential.hash, password: body.password }))
    )
      return reply.code(400).send({ code: 'INVALID_PASSWORD' })
    await db.transaction(async (tx) => {
      await tx.delete(verification).where(eq(verification.value, viewer.id))
      await tx.delete(user).where(eq(user.id, viewer.id))
    })
    const { sessionToken, sessionData, dontRememberToken } = context.authCookies
    reply.header(
      'set-cookie',
      [sessionToken, sessionData, dontRememberToken].map(
        ({ name }) =>
          name + '=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax' + (secure ? '; Secure' : ''),
      ),
    )
    app.log.info({ operation: 'delete-account' }, 'Account deleted')
    return { status: true }
  })
  // Only expose the operations used by this UI. Never accept arbitrary callback URLs or profile fields.
  for (const path of Object.keys(routes) as (keyof typeof routes)[]) {
    app.post(
      '/api/auth/' + path,
      {
        config: limit,
      },
      async (req, reply) => {
        const body = routes[path].parse(req.body)
        if ('email' in body && !testers.has(body.email)) {
          if (path === 'request-password-reset' || path === 'send-verification-email')
            return { status: true }
          return reply.code(403).send({ code: 'INVITE_REQUIRED' })
        }
        const verify = path === 'verify-email'
        const url = new URL('/api/auth/' + path, origin)
        if (verify && 'token' in body) url.searchParams.set('token', body.token)
        const headers = new Headers({
          origin,
          'content-type': 'application/json',
          'x-real-ip': req.ip,
          'accept-language': mailLanguage(req.headers['accept-language']),
        })
        if (req.headers.cookie) headers.set('cookie', req.headers.cookie)
        const payload = path === 'sign-up/email' ? { ...body, name: 'Traveler' } : body
        const response = await auth.handler(
          new Request(url, {
            method: verify ? 'GET' : 'POST',
            headers,
            body: verify ? undefined : JSON.stringify(payload),
          }),
        )
        const cookies = response.headers.getSetCookie()
        if (cookies.length) reply.header('set-cookie', cookies)
        if (!response.ok) {
          if (response.status >= 500) app.log.error({ path }, 'Account operation failed')
          const data = (await response.json().catch(() => ({}))) as { code?: string }
          return reply.code(response.status).send({ code: data?.code ?? 'ACCOUNT_ERROR' })
        }
        return { status: true }
      },
    )
  }
  return async (req: FastifyRequest) => {
    const viewer = await current(req)
    if (!viewer) throw Object.assign(Error('Sign in required'), { statusCode: 401 })
    return viewer.id
  }
}
