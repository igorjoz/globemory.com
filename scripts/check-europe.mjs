import { connect } from '../server/db.ts'
import { searchPlaces, reversePlaces } from '../server/catalog.ts'
import assert from 'node:assert/strict'
const [schema, code, count] = process.argv.slice(2)
assert(/^audit_(eu|am|ao|rm)_[a-z]{2}$/.test(schema))
const url = new URL(process.env.DATABASE_URL)
assert(url.hostname === '127.0.0.1' && url.port === '15432' && url.pathname === '/globemory_dev')
url.searchParams.set(
  'options',
  '-c search_path=' + schema + ',public -c max_parallel_workers_per_gather=0',
)
const db = connect(url.toString())
try {
  const query = async (s) => (await db.$client.query(s)).rows
  const [summary] = await query(
    'select current_schema() s,min(country_code) lo,max(country_code) hi,count(*) n from places',
  )
  assert.deepEqual(summary, { s: schema, lo: code, hi: code, n: count })
  const tests = /^audit_(ao|rm)_/.test(schema)
    ? await query(`select id,name,latitude,longitude from places
      where length(name) between 2 and 65 and name ~ '[[:alnum:]]{2}'
      order by (kind='settlement') desc,population desc,id limit 1`)
    : await query(`(select id,name,latitude,longitude from places where kind='settlement' order by population desc,id limit 1)
 UNION ALL (select id,name,latitude,longitude from places where id<0 and length(name) between 5 and 65 and kind<>'settlement' order by id limit 5)`)
  if (/^audit_(ao|rm)_/.test(schema)) {
    const more = await query(`select id,name,latitude,longitude from places
      where length(name) between 2 and 65 and name ~ '[[:alnum:]]{2}'
      order by (id<0) desc,id limit 6`)
    tests.push(...more.filter(t => t.id !== tests[0]?.id).slice(0,5))
    assert(tests.length)
  }
  const gps = await reversePlaces(db, {
    points: tests.map(({ id, latitude, longitude }) => ({ id: String(id), latitude, longitude })),
  })
  assert(gps.length === tests.length && gps.every((p) => p.matches.some((m) => m.countryCode === code && m.km < 0.001)))
  const ties = []
  let matched = 0
  for (const t of tests) {
    const rows = await searchPlaces(db, { q: t.name, country: code, lang: 'pl' }, false)
    if (rows.some((r) => r.placeId === t.id)) matched++
    else {
      const term = t.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
      const exact = await db.$client.query('select place_id from place_names where term=$1', [term])
      const ids = new Set(exact.rows.map((r) => r.place_id))
      assert(
        ids.size > 12 &&
          ids.has(t.id) &&
          rows.length === 12 &&
          rows.every((r) => ids.has(r.placeId)),
      )
      console.error(t.name, ids.size, 'exact matches')
      ties.push(t.name)
    }
  }
  assert(matched >= Math.min(2,tests.length) && matched >= tests.length - 1)
  console.log(
    JSON.stringify({
      code,
      places: Number(count),
      matched,
      ties,
      gps: gps.length,
      queries: tests.length,
    }),
  )
} finally {
  await db.$client.end()
}
