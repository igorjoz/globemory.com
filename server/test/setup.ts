import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { configuration } from '../config.js'
import { connect, initialize } from '../db.js'
import { sql } from 'drizzle-orm'
import { user } from '../schema.js'
export const testConfig = () =>
  configuration({
    ...parseEnv(readFileSync('server/local.env', 'utf8')),
    DATABASE_URL: 'postgres://globemory:local@127.0.0.1:15432/globemory_test',
    APP_ORIGIN: 'http://127.0.0.1:4173',
    PORT: '3102',
  })
export async function fresh() {
  const db = connect(testConfig().url)
  try {
    await initialize(db)
    await db.execute(sql`truncate table ${user}, verification cascade`)
  } finally {
    await db.$client.end()
  }
}
