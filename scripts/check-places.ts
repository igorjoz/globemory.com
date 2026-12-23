import { connect } from '../server/db.js'
import { searchPlaces, reversePlaces } from '../server/catalog.js'
import assert from 'node:assert/strict'
import { sql } from 'drizzle-orm'

if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required')
const url = new URL(process.env.DATABASE_URL)
url.searchParams.set('options', '-c search_path=incoming_catalog,public')
const db = connect(url.toString())
try {
  await db.execute(sql`SELECT 1 FROM incoming_catalog.places LIMIT 1`)
  for (const q of ['Canaima', 'Caniama', 'Canaima Venezuela', 'Parque del Este Caracas']) {
    const start = performance.now()
    const rows = await searchPlaces(db, { q })
    console.log(
      q,
      Math.round(performance.now() - start),
      'ms',
      rows.slice(0, 3).map((r) => r.name),
    )
    if (q.startsWith('Parque')) {
      assert.equal(
        rows.filter(
          (r) =>
            r.name === 'Parque del Este' &&
            r.kind === 'park' &&
            r.city === 'Caracas' &&
            r.countryCode === 'VEN',
        ).length,
        1,
      )
    } else assert(rows.slice(0, 3).some((r) => r.placeId === 3647119))
  }
  const [gps] = await reversePlaces(db, {
    points: [{ id: 'one', latitude: 10.49254, longitude: -66.83917 }],
  })
  assert(gps.matches.some((m) => m.kind === 'park'))
  if (process.argv.includes('--benchmark')) {
    const batch = {
      points: Array.from({ length: 100 }, (_, i) => ({
        id: String(i),
        latitude: 10.49 + (i % 10) * 0.001,
        longitude: -66.84 + Math.floor(i / 10) * 0.001,
      })),
    }
    for (const [label, run] of [
      ['prefix', () => searchPlaces(db, { q: 'Canai' })],
      ['typo', () => searchPlaces(db, { q: 'Caniama' })],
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
} finally {
  await db.$client.end()
}
