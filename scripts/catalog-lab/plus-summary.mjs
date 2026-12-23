import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const file = (n) => readFileSync('.cache/places/plus/' + n, 'utf8')
const json = (n) => JSON.parse(file(n + '.json'))
const rows = (n) =>
  file(n + '.jsonl')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l))
const metrics = rows('metrics'),
  bench = rows('bench')
const sum = (arr) => arr.reduce((s, x) => s + x.bytes, 0)
const controls = json('live-control')
const changed = (label) =>
  Object.entries(json(label + '-control'))
    .filter(([q, rows]) => JSON.stringify(rows) !== JSON.stringify(controls[q]))
    .map(([q]) => q)
const limits = { prefix: 200, typo: 400, gps: 2000, mixed: 400 }
const reference = {}
const results = []
const minFree = Math.min(...metrics.map((m) => m.freeMin))
const indexes = new Set()
function visit(plan) {
  if (plan['Actual Loops'] > 0 && plan['Index Name']) indexes.add(plan['Index Name'])
  for (const child of plan.Plans ?? []) visit(child)
}
for (const [explain] of json('fast-plans')) visit(explain.Plan)
assert(indexes.has('shortlist') && indexes.has('word_similarity'))
for (const variant of ['live', 'plus', 'direct', 'fast']) {
  const result = { variant, pass: minFree >= 8 * 2 ** 30, performance: {} }
  for (const [kind, limit] of Object.entries(limits)) {
    const runs = bench.filter((m) => m.variant === variant && m.kind === kind)
    assert.deepEqual(
      runs.map((r) => r.round),
      [1, 2, 3],
    )
    assert(runs.every((m) => m.samples.length === 100))
    const rounds = runs.map((m) => m.p95)
    const p95 = [...rounds].sort((a, b) => a - b)[1]
    if (variant === 'live') reference[kind] = p95
    const pass = p95 <= Math.min(limit, 1.1 * reference[kind])
    result.performance[kind] = { rounds, p95, relative: p95 / reference[kind], pass }
    result.pass &&= pass
    if (kind === 'mixed') {
      const samples = runs.flatMap((m) => m.extra)
      assert.equal(samples.length, 45)
      result.edits = Object.fromEntries(
        [...new Set(samples.map((s) => s.q))].map((q) => {
          const ms = samples
            .filter((s) => s.q === q)
            .map((s) => s.ms)
            .sort((a, b) => a - b)
          return [q, { samples: ms.length, median: ms[7], max: ms[14] }]
        }),
      )
    }
  }
  if (variant !== 'live') {
    const layout = json(variant + '-sizes')
    const dictDelta = ['direct', 'fast'].includes(variant)
      ? json('dictionary').bytes +
        (variant === 'fast' ? json('gin').bytes : 0) -
        layout.find((t) => t.relname === 'place_words').bytes
      : 0
    const checked = json(variant + '-verified')
    const checks = [...json(variant + '-before'), ...checked.checks]
    assert(checks.length === 10 && checks.every((c) => c.n === 0))
    assert(file(variant + '-ve.log').includes('VE OK'))
    assert(file(variant + '-quality.log').includes('GPS OK 1049'))
    result.differences = json(variant + '-diff').map((r) => r.q)
    result.changedControls = changed(variant)
    result.afterRestoreCheck = json(variant + '-post')
    assert.equal(result.afterRestoreCheck.gpsInputs, 100)
    result.pass &&= result.afterRestoreCheck.changed.length === 0
    if (variant === 'direct') result.changedAfterRebuild = changed('direct-rebuilt')
    result.pass &&= !result.differences.length && !result.changedControls.length
    result.layout = layout
    result.freshBytes = sum(layout)
    result.searchBytes = sum(layout) + dictDelta
    result.afterTwoUpdatesBytes = sum(json(variant + '-updated'))
    result.afterRestoreBytes = sum(checked.after)
    result.phases = metrics.filter(
      (m) =>
        m.variant === variant &&
        ['build', 'reload', 'repeat', 'rollback', 'restore'].includes(m.phase),
    )
    assert.equal(result.phases.length, 5)
    result.projectionsGiB = [10, 15, 20].map(
      (n) => (n * 1e6 * result.searchBytes) / 464639 / 2 ** 30,
    )
  }
  results.push(result)
}
console.log(JSON.stringify({ minFree, fastIndexesUsed: [...indexes], results }, null, 2))
