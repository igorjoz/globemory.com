// Run only in the network namespace of the disposable database.
import { connect } from './server/build/server/db.js'
import { searchPlaces, reversePlaces } from './server/build/server/catalog.js'
import assert from 'node:assert/strict'
const db = ['c3_reference', 'c3_rehearsal'].map((name) =>
  connect('postgres://journal_api@127.0.0.1:5432/' + name),
)
try {
  for (const reader of db) {
    const {
      rows: [permissions],
    } = await reader.$client.query(`select current_user as role,
     has_table_privilege('catalog_c3.place_tokens','INSERT') as writable,
     has_table_privilege('place_names','UPDATE') as mutable`)
    assert.deepEqual(permissions, { role: 'journal_api', writable: false, mutable: false })
  }
  const { rows } = await db[0].$client.query(`with sample as (
   select id,name,country_code,latitude,longitude,row_number() over (
     partition by country_code order by population desc,id) n
   from places where length(name) between 4 and 80)
   select * from sample where n<=20 order by country_code,n`)
  assert(rows.length >= 100)
  const queries = [
    'Lagos',
    'Abuja',
    'Antarctica',
    'Svalbard',
    'Saint-Denis',
    'Gibraltar',
    'Longyearbyen',
    'Réunion',
    'Lgaos',
    'Abjua',
    'Lagosz',
    'Nigerai',
    'Kano',
    'Mayotte',
    'zzzzzxxx',
  ].map((q) => ({ q, lang: 'pl' }))
  for (const r of rows.filter((r) => Number(r.n) <= 6)) {
    queries.push(
      { q: r.name, country: r.country_code, lang: 'en' },
      { q: r.name.slice(0, 3), lang: 'pl' },
    )
  }
  let hits = 0
  for (const query of queries) {
    const before = await searchPlaces(db[0], query, true)
    const after = await searchPlaces(db[1], query, true)
    assert.deepEqual(after, before, query.q)
    if (after.length) hits++
  }
  assert(hits > queries.length / 2)
  const fallback = queries.slice(0, 15)
  for (const query of fallback) {
    const expected = await searchPlaces(db[0], query, false)
    assert.deepEqual(await searchPlaces(db[1], query, false), expected, query.q)
  }
  const points = rows
    .slice(0, 96)
    .map(({ id, longitude, latitude }) => ({ id: String(id), longitude, latitude }))
  for (const [latitude, longitude] of [
    [90, 0],
    [-90, 0],
    [0, 180],
    [0, -180],
  ])
    points.push({ id: 'edge' + points.length, latitude, longitude })
  const gps = await reversePlaces(db[0], { points }, true)
  assert.deepEqual(await reversePlaces(db[1], { points }, true), gps)
  assert(gps.some((p) => p.matches.length))
  console.log(
    JSON.stringify({
      queries: queries.length,
      fallback: fallback.length,
      hits,
      gps: gps.length,
      changed: 0,
    }),
  )
} finally {
  await Promise.all(db.map((d) => d.$client.end()))
}
