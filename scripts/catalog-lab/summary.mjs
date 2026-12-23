import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const file = (n) => readFileSync('.cache/places/lab/' + n, 'utf8')
const json = (n) => JSON.parse(file(n + '.json'))
const rows = (n) =>
  file(n + '.jsonl')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l))
const metrics = rows('metrics'),
  bench = rows('bench')
const sum = (arr) => arr.reduce((s, x) => s + x.bytes, 0)
const changes = json('original-diff').length
const queries = json('fixtures')
const sameOutput = (v) =>
  JSON.stringify(json(v + '-results')) === JSON.stringify(json('ref-results'))
const limits = { prefix: 200, typo: 400, gps: 2000 }
const reference = {}
const results = []
for (const variant of ['ref', 'a', 'b', 'c', 'd']) {
  const bytes = sum(json(variant + '-sizes'))
  const checked = json(variant + '-verified')
  assert([...checked.checks, ...json(variant + '-before')].every((c) => c.n === 0))
  const differences = json(variant + '-diff').length
  assert(sameOutput(variant))
  assert.equal(checked.checks.length, 5)
  assert.equal(json(variant + '-before').length, 5)
  assert(file(variant + '-ve.log').includes('VE OK'))
  const entries = metrics.filter((m) => m.variant === variant)
  const result = {
    variant,
    bytes,
    indexes: sum(json(variant + '-sizes').map((row) => ({ bytes: row.indexes }))),
    afterTwoUpdates: sum(json(variant + '-updated')),
    postBytes: sum(checked.after),
    textQueries: queries.length,
    uniqueQueries: new Set(queries.map((t) => t.q)).size,
    p95Rounds: {},
    differences,
    changes,
    pass: !changes && !differences,
  }
  for (const [kind, limit] of Object.entries(limits)) {
    const runs = bench.filter((m) => m.variant === variant && m.kind === kind)
    assert.equal(runs.length, 3)
    assert(runs.every((m) => m.samples.length === 100))
    result.p95Rounds[kind] = runs.map((m) => m.p95)
    const p95 = runs.map((m) => m.p95).sort((a, b) => a - b)[1]
    if (variant === 'ref') reference[kind] = p95
    result[kind] = p95
    result.pass &&= p95 <= Math.min(limit, 1.1 * reference[kind])
  }
  result.phases = entries.filter((m) =>
    ['build', 'reload', 'repeat', 'rollback', 'restore'].includes(m.phase),
  )
  assert.equal(result.phases.length, 5)
  result.peakAnon = Math.max(...entries.map((m) => m.peakAnon))
  result.minFree = Math.min(...entries.map((m) => m.freeMin))
  result.pass &&= result.minFree >= 8 * 2 ** 30
  result.projectionsGiB = [10, 15, 20].map((n) => (n * 1e6 * bytes) / 464639 / 2 ** 30)
  results.push(result)
}
console.log(JSON.stringify(results, null, 2))
