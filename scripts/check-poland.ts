import { connect } from '../server/db.js'
import { searchPlaces, reversePlaces } from '../server/catalog.js'
import assert from 'node:assert/strict'
import { sql } from 'drizzle-orm'

if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required')
const url = new URL(process.env.DATABASE_URL)
const stage = process.argv.includes('--stage')
if (stage) url.searchParams.set('options', '-c search_path=regional_catalog,public')
const db = connect(url.toString())
try {
  if (stage) await db.execute(sql`SELECT 1 FROM regional_catalog.places LIMIT 1`)
  const result = await db.execute(
    sql`SELECT kind,count(*)::int AS n FROM places WHERE country_code='POL' GROUP BY kind ORDER BY n DESC`,
  )
  console.log(result.rows)
  const queries = [
    ['Łódź', 'Łódź'],
    ['Lodz', 'Łódź'],
    ['Warsaw', 'Warsaw|Warszawa'],
    ['Białowieża', 'Białowieża'],
    ['Bialowieski Park Narodowy', 'Białowieski Park Narodowy'],
    ['Lazienki Warszawa', 'Łazienki'],
    ['Wawel Kraków', 'Wawel'],
    ['Morskie Oko', 'Morskie Oko'],
    ['Wieliczka', 'Wieliczka'],
    ['Muzeum Powstania Warszawskiego', 'Muzeum Powstania Warszawskiego'],
    ['Bialowiesik', 'Białowieski'],
    ...(stage
      ? []
      : [
          ['Milano', 'Milan'],
          ['Como', 'Como'],
          ['Bellagio', 'Bellagio'],
        ]),
  ]
  const failed = []
  for (const [q, expected] of queries) {
    const t = performance.now()
    const rows = await searchPlaces(db, { q, lang: 'pl' })
    const code = ['Milano', 'Como', 'Bellagio'].includes(q) ? 'ITA' : 'POL'
    console.log(
      q,
      Math.round(performance.now() - t),
      rows.slice(0, 3).map((r) => [r.name, r.city, r.kind]),
    )
    if (q === 'Lazienki Warszawa')
      assert.equal(
        rows.filter((r) => r.name === 'Łazienki Królewskie' && r.kind === 'park').length,
        1,
      )
    if (q === 'Morskie Oko') assert(rows.some((r) => r.kind === 'water' && r.position[1] < 49.3))
    if (
      !rows.some(
        (r) => r.countryCode === code && new RegExp(expected, 'i').test(r.name + ' ' + r.alias),
      )
    )
      failed.push(q)
  }
  const point = { latitude: 52.214, longitude: 21.035, id: 'one' }
  const [gps] = await reversePlaces(db, { points: [point] })
  console.log(
    'GPS',
    gps.matches.map((m) => m.name),
  )
  assert(gps.matches.some((m) => m.countryCode === 'POL' && m.kind !== 'settlement'))
  if (process.argv.includes('--benchmark')) {
    const batch = {
      points: Array.from({ length: 100 }, (_, i) => ({
        ...point,
        id: String(i),
        latitude: point.latitude + (i % 10) * 0.001,
        longitude: point.longitude + Math.floor(i / 10) * 0.001,
      })),
    }
    for (const [label, run] of [
      ['prefix', () => searchPlaces(db, { q: 'Lazien' })],
      ['typo', () => searchPlaces(db, { q: 'Bialowiesik' })],
      ['GPS', () => reversePlaces(db, batch)],
    ] as const) {
      const samples: number[] = []
      await Promise.all(
        Array.from({ length: 5 }, async () => {
          for (let i = 0; i < 5; i++) {
            const start = performance.now()
            await run()
            samples.push(performance.now() - start)
          }
        }),
      )
      samples.sort((a, b) => a - b)
      console.log(label, 'p95 (ms)', Math.round(samples[Math.ceil(0.95 * samples.length) - 1]))
    }
  }
  assert.deepEqual(failed, [])
} finally {
  await db.$client.end()
}
