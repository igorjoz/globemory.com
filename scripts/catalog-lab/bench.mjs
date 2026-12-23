import { pool, dir, measure, variant } from './common.mjs'
import { gps, search, ready, coords } from './search.mjs'
import { appendFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const round = Number(process.argv[3])
assert([1, 2, 3].includes(round))
const prefix = ['Lazien', 'Bialow', 'Krakow', 'Bratisl', 'Spissk']
const typo = ['Bialowiesik', 'Lazienik', 'Karkonosik', 'Wileiczka', 'Bratisalva']
// Same mixed trip on all schemas. Each request carries 100 distinct positions.
// In each 100-query round: 85 swaps and five examples per additional edit.
const edits = ['bialowiesxi', 'bialowieskki', 'bialowiski']
const route = [0, 1, 2, 3, 9, 3, 9, 3, 9, 4]
const points = Array.from({ length: 100 }, (_, i) => {
  const [y, x] = coords[route[i % 10]]
  return { id: String(i), latitude: y + Math.floor(i / 10) * 0.001, longitude: x + (i % 7) * 0.001 }
})
try {
  await ready()
  for (const [kind, run] of [
    ['prefix', (i) => search(prefix[i % 5])],
    ['typo', (i) => search(typo[i % 5])],
    ['gps', () => gps(points)],
    ...(process.env.PLUS_LAB
      ? [['mixed', (i) => search(i % 20 < 3 ? edits[i % 20] : typo[i % 5])]]
      : []),
  ]) {
    if (process.env.C3_GPS_ONLY && kind !== 'gps') continue
    const samples = [],
      extra = []
    async function clients(n, collect) {
      await Promise.all(
        Array.from({ length: 5 }, async (_, c) => {
          for (let j = 0; j < n; j++) {
            const t = performance.now()
            const rows = await run(j + c)
            assert(rows.length > 0)
            if (collect) {
              const ms = performance.now() - t
              samples.push(ms)
              if (kind === 'mixed' && (j + c) % 20 < 3) extra.push({ q: edits[(j + c) % 20], ms })
            }
          }
        }),
      )
    }
    await clients(2, false)
    await measure(kind + round, () => clients(20, true))
    samples.sort((a, b) => a - b)
    const p95 = samples[94]
    console.log(variant, round, kind, p95)
    appendFileSync(
      dir + '/bench.jsonl',
      JSON.stringify({ variant, round, kind, p95, samples, extra }) + '\n',
    )
  }
} finally {
  await pool.end()
}
