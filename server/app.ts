import { terrainRoutes } from './terrain.js'
import Fastify, { LogController } from 'fastify'
import rateLimit from '@fastify/rate-limit'
import { sql } from 'drizzle-orm'
import { ZodError } from 'zod'
import { accounts } from './auth.js'
import { journalRoutes } from './journal.js'
import { connect } from './db.js'
import type { Config } from './config.js'

export async function createApp(config: Config) {
  const app = Fastify({
    bodyLimit: 1024 * 1024,
    logger: config.secure,
    logController: new LogController({ disableRequestLogging: true }),
    trustProxy: config.secure ? (_address, hop) => hop === 0 : false,
  })
  const db = connect(config.url)
  app.addHook('onClose', async () => {
    await db.$client.end()
  })
  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store')
    if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin !== config.origin)
      return reply.code(403).send({ code: 'ORIGIN' })
  })
  app.setErrorHandler((err, req, reply) => {
    const status =
      err instanceof ZodError ? 400 : ((err as { statusCode?: number }).statusCode ?? 500)
    if (status >= 500)
      app.log.error(
        { route: req.routeOptions.url, method: req.method, status },
        'API request failed',
      )
    const codes: Record<number, string> = {
      400: 'INVALID_DATA',
      401: 'SIGN_IN_REQUIRED',
      404: 'NOT_FOUND',
      409:
        err instanceof Error && err.message === 'STOP_REMOVAL_NOT_CONFIRMED'
          ? err.message
          : 'KEY_REUSED',
      412: req.url.includes('country-marks') ? 'MARK_CHANGED' : 'ENTRY_CHANGED',
      413: 'PHOTO_LIMIT',
      415: 'INVALID_PHOTO',
      429: 'RATE_LIMIT',
      507: 'STORAGE_FULL',
    }
    reply.code(status).send({ code: codes[status] ?? 'REQUEST_FAILED' })
  })
  await app.register(rateLimit, { global: false })
  terrainRoutes(app)
  const streets = process.env.STREET_MAP !== 'false'
  app.get('/api/v1/map/config', async () => ({
    mobile: process.env.MOBILE_ATLAS !== 'false',
    streets,
  }))
  if (streets) terrainRoutes(app, { vector: true })
  app.get('/api/health', async () => {
    await db.execute(sql`select 1 from countries limit 1`)
    return { status: 'ok' }
  })
  const authorize = accounts(app, db, config)
  await app.register(async (api) => journalRoutes(api, db, authorize, config), {
    prefix: '/api/v1',
  })
  return app
}
