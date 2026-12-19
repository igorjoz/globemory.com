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
    PHOTO_ROOT: '.cache/photos-test',
  })
export async function fresh() {
  const db = connect(testConfig().url)
  try {
    await initialize(db)
    // Small offline fixture matching GeoNames cities500, independent of production imports.
    await db.execute(sql`
      INSERT INTO places VALUES
        (3173435,'Milan','Lombardy','ITA',9.18951,45.46427,1300000),
        (3178229,'Como','Lombardy','ITA',9.0832,45.80819,80000),
        (3182230,'Bellagio','Lombardy','ITA',9.26182,45.98772,3000),
        (2170880,'Como','New South Wales','AUS',151.06389,-33.99941,4000)
        ON CONFLICT DO NOTHING;
      INSERT INTO place_names VALUES
        ('mediolan',3173435),('milan',3173435),('milano',3173435),
        ('como',3178229),('bellagio',3182230),('como',2170880)
        ON CONFLICT DO NOTHING
    `)
    await db.execute(sql`truncate table ${user}, verification cascade`)
  } finally {
    await db.$client.end()
  }
}
