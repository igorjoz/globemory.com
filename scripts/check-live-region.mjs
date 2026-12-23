import { connect } from './server/build/server/db.js'
import { searchPlaces, reversePlaces } from './server/build/server/catalog.js'
import assert from 'node:assert/strict'
const [code, n] = process.argv.slice(2)
const db = connect(process.env.DATABASE_URL)
try {
  assert.equal(process.env.CATALOG_C3, '1')
  const { rows } = await db.$client.query(
    `select id,name,latitude,longitude from places
   where country_code=$1 and id<0 and length(name) between 2 and 65 order by (length(name)>=5) desc, id limit 12`,
    [code],
  )
  assert(rows.length)
  const points = rows.map(({ id, latitude, longitude }) => ({
    id: String(id),
    latitude,
    longitude,
  }))
  const gps = await reversePlaces(db, { points })
  assert(gps.some((p) => p.matches.some((m) => m.countryCode === code && m.km < 0.001)))
  let hit
  for (const t of rows) {
    const results = await searchPlaces(db, { q: t.name, country: code, lang: 'pl' })
    if (results.some((r) => r.placeId === t.id)) {
      hit = t
      break
    }
  }
  assert(hit, code)
  const count = await db.$client.query('select count(*) from places where country_code=$1', [code])
  assert.equal(count.rows[0].count, n)
  console.log(code, n, hit.name)
} finally {
  await db.$client.end()
}
