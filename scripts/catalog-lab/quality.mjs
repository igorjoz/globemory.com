import { dir, variant as v, query, pool } from './common.mjs'
import { ready, search, gps, coords, explain } from './search.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const save = (name, data) => writeFileSync(dir + '/' + name + '.json', JSON.stringify(data))
const load = (name) => JSON.parse(readFileSync(dir + '/' + name + '.json'))
try {
  await ready()
  if (v === 'ref') {
    const special = [
      'Łódź',
      'Lodz',
      'Caniama',
      'Canaima',
      'Bialowiesik',
      'Praga',
      'Praha',
      'Prague',
      'Most Karola',
      'Karlův most',
      'Charles Bridge',
      'Łazienki Warszawa',
      'Wawel Kraków',
      'Narodni park Sumava',
      'Slovensky raj',
      'Białowieża',
      'Český Krumlov',
      'par',
      'muze',
      'sant',
      'Morskie Oko',
      'Gerlachovský štít',
      '東京',
      'القاهرة',
      'Москва',
      'zzxxqqxyz',
      '!!',
      'no',
      'pa',
      'Milano',
      'Como',
      'Bellagio',
      'Lazienkz',
      'hotel',
      'museum',
      'park',
      'Sněžka',
      'Krakow',
      'Bratysława',
    ]
    const fixtures = special.flatMap((q) => [
      { q, lang: 'pl' },
      { q, lang: 'en', country: 'CZE' },
    ])
    const names = await query(
      `SELECT DISTINCT term COLLATE "C" AS q FROM place_names WHERE length(term) BETWEEN 6 AND 36 AND place_id%311=0 ORDER BY 1`,
    )
    const distinct = new Set(special)
    for (let i = 0; i < names.length && distinct.size < 1010; i++) {
      const term = names[i].q
      const q =
        i % 5 === 1
          ? term.slice(0, 5)
          : i % 25 === 2
            ? term.slice(0, 2) + term[3] + term[2] + term.slice(4)
            : term
      if (distinct.has(q)) continue
      distinct.add(q)
      fixtures.push({
        q,
        lang: i % 2 ? 'pl' : 'en',
        country: ['POL', 'CZE', 'SVK', undefined][i % 4],
      })
    }
    assert(distinct.size >= 1000)
    save('fixtures', fixtures)
  }
  const fixtures = load('fixtures')
  await explain()
  async function run(raw) {
    const data = []
    for (let i = 0; i < fixtures.length; i += 4) {
      data.push(...(await Promise.all(fixtures.slice(i, i + 4).map((q) => search(q, raw)))))
      if (i % 200 === 0) console.log(v, raw, i)
    }
    data.push(
      await gps(coords.map(([latitude, longitude], i) => ({ latitude, longitude, id: String(i) }))),
    )
    return data
  }
  const data = await run(false)
  save(v + '-results', data)
  const base = v === 'ref' ? await run(true) : load('ref-results')
  const diffs = []
  data.forEach((value, i) => {
    if (JSON.stringify(value) !== JSON.stringify(base[i]))
      diffs.push({ q: fixtures[i] ?? 'GPS', expected: base[i], actual: value })
  })
  save(v + '-diff', diffs)
  console.log('comparisons', data.length, 'differences', diffs.length)
  if (v !== 'ref') assert.equal(diffs.length, 0)
} finally {
  await pool.end()
}
