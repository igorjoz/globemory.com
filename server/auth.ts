import { emailTemplate, mailLanguage } from './emailTemplates.js'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { fromNodeHeaders } from 'better-auth/node'
import { mailTransport } from './mail.js'
import { z } from 'zod'
import { and, count, eq, gt, lt, sql } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { Database } from './db.js'
import type { Config } from './config.js'
import { diskFull } from './disk.js'
import { account, user, session, verification } from './schema.js'

const email = z.string().trim().toLowerCase().pipe(z.email())
const password = z.string().min(8).max(128)
const credentials = z.strictObject({ email, password })
const registration = z.strictObject({
  email,
  password,
  acceptTerms: z.literal(true),
  turnstile: z.string().min(1).max(2048).optional(),
})
const address = z.strictObject({ email })
const token = z.string().min(1).max(2048)
const routes = {
  'sign-up/email': registration,
  'sign-in/email': credentials,
  'request-password-reset': address,
  'send-verification-email': address,
  'reset-password': z.strictObject({ token, newPassword: password }),
  'verify-email': z.strictObject({ token }),
  'sign-out': z.strictObject({}),
}
const hour = 3600_000
const day = 24 * hour
// Timestamps of recent events, pruned to the given window on every read.
class Window {
  private times: number[] = []
  constructor(private span: number) {}
  count(now = Date.now()) {
    this.times = this.times.filter((t) => now - t < this.span)
    return this.times.length
  }
  add(now = Date.now()) {
    this.times.push(now)
  }
}
export async function verifyTurnstile(secret: string, token: string, ip: string) {
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10000),
    })
    return ((await response.json()) as { success?: boolean }).success === true
  } catch {
    return false
  }
}
export function accounts(app: FastifyInstance, db: Database, config: Config) {
  const { testers, origin, smtp, secure, limits } = config
  const transport = mailTransport(config)
  // Read on every request so tests and a restart pick up the current mode.
  const allowed = (address: string) => config.open || testers.has(address)
  const mailHour = new Window(hour)
  const mailDay = new Window(day)
  const signups = new Map<string, Window>()
  const mailAvailable = (share = 1) =>
    mailHour.count() < limits.mailPerHour * share && mailDay.count() < limits.mailPerDay * share
  async function send(to: string, token: string, reset: boolean, request?: Request) {
    if (!allowed(to) || !smtp || !transport) return
    if (!mailAvailable()) {
      app.log.error({ operation: reset ? 'reset-password' : 'verify-email' }, 'Mail limit reached')
      return
    }
    mailHour.add()
    mailDay.add()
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
  // Tells the owner about a new account without naming it: the privacy policy
  // does not list the owner's mailbox provider as a recipient of user data.
  // Notices stop at half of the mail quota to leave room for account links.
  async function notifyOwner() {
    if (!config.notify || !smtp || !transport) return
    if (!mailAvailable(0.5)) {
      app.log.warn({ operation: 'sign-up-notice' }, 'Mail reserved for account links')
      return
    }
    mailHour.add()
    mailDay.add()
    try {
      const [{ total }] = await db.select({ total: count() }).from(user)
      await transport.sendMail({
        from: { name: 'Globemory', address: smtp.from },
        to: config.notify,
        subject: 'Nowe konto w Globemory',
        text:
          'Ktoś właśnie założył konto w Globemory. Adres e-mail czeka jeszcze na potwierdzenie.\n\n' +
          'Liczba wszystkich kont: ' +
          total,
      })
    } catch {
      app.log.error({ operation: 'sign-up-notice' }, 'Sign-up notice failed')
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
    databaseHooks: {
      user: {
        create: {
          after: async () => {
            void notifyOwner()
          },
        },
      },
    },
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
    for (const [ip, window] of signups) if (!window.count()) signups.delete(ip)
    try {
      await db.delete(session).where(lt(session.expiresAt, new Date()))
      await db.delete(verification).where(lt(verification.expiresAt, new Date()))
      // Accounts that never confirmed their address hold no journal data.
      await db
        .delete(user)
        .where(
          and(
            eq(user.emailVerified, false),
            lt(user.createdAt, new Date(Date.now() - limits.unverifiedDays * day)),
          ),
        )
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
    if (!data?.user.emailVerified || !allowed(data.user.email)) return null
    return { id: data.user.id, email: data.user.email }
  }
  app.get('/api/auth/get-session', async (req) => ({ user: await current(req) }))
  app.get('/api/auth/config', async () => ({
    registration: config.open ? 'open' : 'invite',
    turnstile: config.turnstile?.site ?? null,
  }))
  // Every sign-up needs free disk space and, when configured, Turnstile. Open
  // registration adds per-address and daily limits and the mailbox quota.
  async function admit(req: FastifyRequest, body: z.infer<typeof registration>) {
    if (await diskFull(config)) {
      app.log.error({ operation: 'sign-up' }, 'Free disk space below the reserve')
      return 'STORAGE_FULL'
    }
    if (config.turnstile) {
      const check = config.turnstile.verify ?? verifyTurnstile.bind(null, config.turnstile.secret)
      if (!body.turnstile || !(await check(body.turnstile, req.ip))) return 'CAPTCHA_FAILED'
    }
    if (!config.open) return null
    if ((signups.get(req.ip)?.count() ?? 0) >= limits.signupsPerAddress) return 'SIGNUP_LIMIT'
    const [{ total }] = await db
      .select({ total: count() })
      .from(user)
      .where(gt(user.createdAt, sql`now() - interval '1 day'`))
    if (total >= limits.signupsPerDay || !mailAvailable()) return 'SIGNUP_PAUSED'
    return null
  }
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
        if ('email' in body && !allowed(body.email)) {
          if (path === 'request-password-reset' || path === 'send-verification-email')
            return { status: true }
          return reply.code(403).send({ code: 'INVITE_REQUIRED' })
        }
        const signUp = path === 'sign-up/email'
        if (signUp) {
          const refused = await admit(req, body as z.infer<typeof registration>)
          if (refused)
            return reply
              .code(refused === 'CAPTCHA_FAILED' ? 400 : refused === 'STORAGE_FULL' ? 507 : 429)
              .send({ code: refused })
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
        // better-auth accepts only its own fields. Terms and Turnstile are checked above.
        const payload =
          signUp && 'password' in body
            ? { email: body.email, password: body.password, name: 'Traveler' }
            : body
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
        if (signUp && config.open) {
          const window = signups.get(req.ip) ?? new Window(day)
          window.add()
          signups.set(req.ip, window)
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
