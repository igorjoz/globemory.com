import { readFileSync, writeFileSync } from 'node:fs'
import { connect } from '../../server/db.ts'
import { searchPlaces, reversePlaces } from '../../server/catalog.ts'
import assert from 'node:assert/strict'
import { pool, dir, variant } from './common.mjs'
import { ready, search, gps, coords, explain } from './search.mjs'
assert(process.env.C3_TEST && variant === 'fast')
const fixtures = JSON.parse(readFileSync('.cache/places/lab/fixtures.json'))
for (const q of [
  'Lazienkz',
  'Canaima',
  'bialowiesxi',
  'bialowieskki',
  'bialowiski',
  'Berlin',
  'Brandenburger Tor',
  'Zugspitze',
  'Zürich',
  'Matterhorn',
  'Genewa',
  'Stonehenge',
  'British Museum',
  'Titanic Belfast',
  'Edinburgh Castle',
  'Cardiff Castle',
  'Nowy Jork',
  'Denali',
  'Statue of Liberty',
  'Yellowstone National Park',
  'Alcatraz Island',
  'Pearl Harbor',
])
  fixtures.push({ q, lang: 'pl' })
const diff = []
const ref = connect(process.env.DATABASE_URL)
try {
  await ready()
  await explain()
  for (let i = 0; i < fixtures.length; i += 2) {
    await Promise.all(
      fixtures.slice(i, i + 2).map(async (q) => {
        const [old, next] = await Promise.all([searchPlaces(ref, q), search(q)])
        if (JSON.stringify(old) !== JSON.stringify(next)) diff.push({ q, old, next })
      }),
    )
    if (i % 100 === 0) console.log(i, diff.length)
  }
  const pts = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    latitude: coords[i % 10][0] - Math.sign(coords[i % 10][0]) * Math.floor(i / 10) * 0.001,
    longitude: coords[i % 10][1],
  }))
  const result = await gps(pts)
  const baseline = JSON.parse(JSON.stringify(await reversePlaces(ref, { points: pts })))
  assert.deepEqual(JSON.parse(JSON.stringify(result)), baseline)
  writeFileSync(dir + '/differences.json', JSON.stringify(diff))
  console.log('GPS OK', fixtures.length, diff.length)
} finally {
  await Promise.all([ref.$client.end(), pool.end()])
}
