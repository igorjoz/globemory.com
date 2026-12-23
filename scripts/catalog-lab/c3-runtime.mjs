import { connect } from '../../server/db.ts'
import { searchPlaces, reversePlaces } from '../../server/catalog.ts'
import assert from 'node:assert/strict'
import fixtures from '../../.cache/places/lab/fixtures.json' with { type: 'json' }
const db = connect(process.env.DATABASE_URL)
const queries = [
  ...fixtures,
  ...[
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
  ].map((q) => ({ q, lang: 'pl' })),
]
const changed = []
try {
  for (const [i, q] of queries.entries()) {
    const original = await searchPlaces(db, q, false)
    const next = await searchPlaces(db, q, true)
    if (JSON.stringify(original) !== JSON.stringify(next)) changed.push(q)
    if (i % 100 === 0) console.log(i, changed.length)
  }
  console.log('Checked', queries.length, changed.slice(0, 10))
  assert.equal(changed.length, 0)
  const points = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    latitude: 52.214 + i / 10000,
    longitude: 21.035,
  }))
  const gps = await reversePlaces(db, { points })
  assert.equal(gps.length, 100)
  console.log('PASS')
} finally {
  await db.$client.end()
}
