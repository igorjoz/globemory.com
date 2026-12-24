import { testConfig, fresh } from './setup.js'
import { createApp } from '../app.js'
import { connect } from '../db.js'
import { user } from '../schema.js'
import { eq } from 'drizzle-orm'
const config = testConfig()
config.testers.add('polish@example.test')
config.testers.add('deleted@example.test')
await fresh()
const app = await createApp(config)
const seeded = await app.inject({
  url: '/api/auth/sign-up/email',
  method: 'POST',
  payload: { email: 'alice@example.test', password: 'screenshots-only', acceptTerms: true },
  headers: { origin: config.origin },
})
if (seeded.statusCode !== 200) throw Error('Failed to seed test viewer')
const db = connect(config.url)
await db.update(user).set({ emailVerified: true }).where(eq(user.email, 'alice@example.test'))
await db.$client.end()
await app.listen({ host: '127.0.0.1', port: config.port })
