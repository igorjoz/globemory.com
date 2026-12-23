import { pool, variant, dir } from './common.mjs'
import { coords, gps, ready, search } from './search.mjs'
import { writeFileSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
assert(process.env.PLUS_LAB && ['live', 'direct', 'fast', 'plus'].includes(variant))
const route = [0, 1, 2, 3, 9, 3, 9, 3, 9, 4]
const points = Array.from({ length: 100 }, (_, i) => {
  const [y, x] = coords[route[i % 10]]
  return { id: String(i), latitude: y + Math.floor(i / 10) * 0.001, longitude: x + (i % 7) * 0.001 }
})
const tests = [
  'bialowiesxi',
  'bialowieskki',
  'bialowiski',
  'Lazienkz',
  'Canaima',
  'Krakoww',
  'Bratislava',
  'Bratislva',
  'Spissky hrd',
  'Karlov must',
  'Karkonsze',
  'Zakopnae',
  'Strbske plso',
  'Tatrznski',
  'Warszwa',
  'Prahaa',
  'Wielicza',
  'Banska Bystrca',
  'Koscie',
  'Cesky Krumlv',
]
const file = dir + '/post-live.json'
try {
  await ready()
  const data = { points: await gps(points), rows: {} }
  for (const q of tests) data.rows[q] = await search(q)
  if (variant === 'live') writeFileSync(file, JSON.stringify(data))
  const ref = JSON.parse(readFileSync(file))
  assert.deepEqual(JSON.parse(JSON.stringify(data.points)), ref.points)
  const changed = tests.filter((q) => JSON.stringify(data.rows[q]) !== JSON.stringify(ref.rows[q]))
  writeFileSync(
    dir + '/' + variant + '-post.json',
    JSON.stringify({ gpsInputs: points.length, tests, changed }),
  )
  console.log(variant, changed)
} finally {
  await pool.end()
}
