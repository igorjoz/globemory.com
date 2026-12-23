// Read the unmodified local tables with the unmodified application SQL.
import { readFileSync, writeFileSync } from 'node:fs'
import { pool, dir, variant } from './common.mjs'
import { searchPlaces, reversePlaces } from '../../server/catalog.ts'
import { drizzle } from 'drizzle-orm/node-postgres'
import { coords } from './search.mjs'
import assert from 'node:assert/strict'
assert.equal(variant, 'ref')
const client = await pool.connect()
try {
  await client.query('BEGIN READ ONLY; SET LOCAL search_path=public')
  const db = drizzle(client)
  const fixtures = JSON.parse(readFileSync(dir + '/fixtures.json'))
  const baseline = JSON.parse(readFileSync(dir + '/ref-results.json'))
  const changes = []
  for (const [i, q] of fixtures.entries()) {
    const rows = await searchPlaces(db, q)
    if (JSON.stringify(rows) !== JSON.stringify(baseline[i]))
      changes.push({ q, rows, expected: baseline[i] })
    if (i % 200 === 0) console.log(i)
  }
  const locations = await reversePlaces(db, {
    points: coords.map(([latitude, longitude], i) => ({ latitude, longitude, id: String(i) })),
  })
  assert.deepEqual(JSON.parse(JSON.stringify(locations)), baseline.at(-1))
  writeFileSync(dir + '/original-diff.json', JSON.stringify(changes))
  console.log('Original differences', changes.length)
} finally {
  client.release(true)
  await pool.end()
}
