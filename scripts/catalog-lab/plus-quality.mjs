import { pool, dir, variant as v } from './common.mjs'
import { gps, search, coords, ready, explain } from './search.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const previous = (n) => JSON.parse(readFileSync('.cache/places/lab/' + n + '.json'))
const fixtures = previous('fixtures')
const base = previous('ref-results')
for (const { q, rows } of previous('original-diff')) {
  const i = fixtures.findIndex((r) => JSON.stringify(r) === JSON.stringify(q))
  assert(i >= 0)
  base[i] = rows
}
const differences = []
try {
  await ready()
  await explain()
  for (let i = 0; i < fixtures.length; i += 4) {
    const out = await Promise.all(fixtures.slice(i, i + 4).map((q) => search(q)))
    out.forEach((rows, j) => {
      if (JSON.stringify(rows) !== JSON.stringify(base[i + j]))
        differences.push({ q: fixtures[i + j], actual: rows, expected: base[i + j] })
    })
    if (i % 200 === 0) console.log(v, i, differences.length)
  }
  const geos = await gps(
    coords.map(([latitude, longitude], i) => ({ latitude, longitude, id: String(i) })),
  )
  assert.deepEqual(JSON.parse(JSON.stringify(geos)), base.at(-1))
  writeFileSync(dir + '/' + v + '-diff.json', JSON.stringify(differences))
  console.log('GPS OK', fixtures.length, differences.length)
} finally {
  await pool.end()
}
