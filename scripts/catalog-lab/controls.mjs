import { pool, query, dir, variant as v } from './common.mjs'
import { ready, search } from './search.mjs'
import { writeFileSync } from 'node:fs'
try {
  await ready()
  const results = {}
  for (const q of [
    'Canaima',
    'Lazienkz',
    'bialowiesxi',
    'bialowieskki',
    'bialowiski',
    'Bialowiesik',
    'Lazienki Warszawa',
    'Most Karola',
    'Slovensky raj',
  ]) {
    const rows = await search({ q, lang: 'pl' })
    console.log(q, rows.length, rows[0]?.name)
    results[q] = rows
  }
  const suffix = process.argv.includes('--reindex') ? '-rebuilt' : ''
  writeFileSync(dir + '/' + v + suffix + '-control.json', JSON.stringify(results))
  if (v === 'live')
    writeFileSync(
      dir + '/dictionary.json',
      JSON.stringify(
        (
          await query(
            "select pg_total_relation_size('public.place_words')::int bytes, pg_indexes_size('public.place_words')::int indexes",
          )
        )[0],
      ),
    )
} finally {
  await pool.end()
}
