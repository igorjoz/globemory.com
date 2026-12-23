import { pool, dir, variant, ve } from './common.mjs'
import { search, gps, ready } from './search.mjs'
import { writeFileSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
try {
  assert(ve)
  await ready()
  const data = {}
  for (const q of ['Canaima', 'Caniama', 'Canaima Venezuela', 'Parque del Este Caracas']) {
    const rows = await search(q)
    assert(
      rows.some((r) =>
        q.startsWith('Parque')
          ? r.name === 'Parque del Este' && r.city === 'Caracas'
          : r.placeId === 3647119,
      ),
    )
    data[q] = rows
  }
  data.gps = await gps([{ id: 'one', latitude: 10.49254, longitude: -66.83917 }])
  assert(data.gps[0].matches.some((r) => r.kind === 'park'))
  const file = dir + '/ve.json'
  if (variant === 'ref') writeFileSync(file, JSON.stringify(data))
  else assert.equal(JSON.stringify(data), readFileSync(file, 'utf8'))
  console.log(variant, 'VE OK')
} finally {
  await pool.end()
}
