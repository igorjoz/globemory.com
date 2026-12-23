import { PgDialect } from 'drizzle-orm/pg-core'
import { searchPlaces, reversePlaces } from '../../server/catalog.ts'
import { pool, query, variant, dir, schema, ve } from './common.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dialect = new PgDialect()
const dict = ['b', 'c', 'd', 'plus'].includes(variant)
const blocks = ['c', 'd', 'plus'].includes(variant)
// Adapt only the access paths of the application's real queries in the lab.
function adapt(text, params) {
  // For a single uncorrected word a context-only match always fails the
  // original strongest >= 4 condition. Avoid the per-alias aggregate.
  if (variant === 'fast' && text.includes('AS weight WHERE false')) {
    const input = text.match(/END AS points FROM unnest\((\$([0-9]+))::text\[\]\) w/)
    assert(input)
    if (params[Number(input[2]) - 1].length === 1) {
      const arg = '(' + input[1] + '::text[])[1]'
      const start = text.indexOf('CROSS JOIN LATERAL (', text.indexOf('), ranked AS ('))
      const end = text.indexOf('), best AS (', start)
      assert(start > 0 && end > start)
      text =
        text.slice(0, start) +
        `CROSS JOIN LATERAL (
        SELECT CASE WHEN ${arg}=ANY(string_to_array(n.term,' ')) THEN 5 ELSE 4 END AS total
      ) score WHERE strpos(' '||n.term,' '||${arg})>0
      ` +
        text.slice(end)
    }
  }
  if (variant === 'live' || !text.includes('candidates AS MATERIALIZED')) return text
  assert(text.includes('token LIKE') && text.includes('token=word LIMIT 200'))
  if (variant === 'direct' || variant === 'fast') {
    const access = text
      .replaceAll(
        /SELECT place_id FROM place_tokens WHERE token LIKE (\$\d+) ORDER BY token USING ~<~,place_id LIMIT 750/g,
        'SELECT unnest(ids) AS place_id FROM place_tokens WHERE token LIKE $1 ORDER BY token,block LIMIT 750',
      )
      .replace(
        'SELECT place_id FROM place_tokens WHERE token=word LIMIT 200',
        'SELECT unnest(ids) AS place_id FROM place_tokens WHERE token=word COLLATE "C" ORDER BY block LIMIT 200',
      )
    // Keep the existing GiST for similarity ties. Fetch postings from the isolated copy.
    if (process.argv.includes('--reindex')) return access
    const original = ve ? 'lab_ve.place_words' : 'public.place_words'
    const retained = access.replaceAll('place_words', original)
    if (variant !== 'fast') return retained
    // Use GIN only when all qualifying words through the 12th are known.
    // In a boundary tie GiST remains the authority, including ties on input itself.
    const nearest = 'SELECT word FROM ' + original + ' ORDER BY word <-> input LIMIT 12'
    return retained.replace(
      nearest,
      `
      WITH shortlist AS MATERIALIZED (
        SELECT word,(word || '') <-> input AS dist FROM place_words
        WHERE (word || '') % input AND similarity(word,input)>=0.35
        ORDER BY dist LIMIT 13
      ), boundary AS MATERIALIZED (
        SELECT (SELECT dist FROM shortlist ORDER BY dist OFFSET 11 LIMIT 1)
          = (SELECT dist FROM shortlist ORDER BY dist OFFSET 12 LIMIT 1) AS tied
      )
      (SELECT word FROM shortlist WHERE NOT coalesce((SELECT tied FROM boundary),false) ORDER BY dist LIMIT 12)
      UNION ALL
      (SELECT word FROM ${original} WHERE (SELECT tied FROM boundary) ORDER BY word <-> input LIMIT 12)
    `,
    )
  }
  text = text
    .replace('token=word LIMIT 200', 'token=word ORDER BY place_id LIMIT 200')
    .replace(
      'SELECT word FROM place_words ORDER BY word <-> input LIMIT 12',
      'SELECT word FROM (SELECT word,word <-> input dist FROM place_words WHERE length(word)>=4 ORDER BY dist FETCH FIRST 12 ROWS WITH TIES) nearest ORDER BY dist,word COLLATE "C" LIMIT 12',
    )

    .replace(
      'FROM jsonb_array_elements(aliases::jsonb)',
      'FROM jsonb_array_elements(aliases::jsonb) WITH ORDINALITY',
    )
    .replace(') DESC LIMIT 1) AS alias', ') DESC,ordinality LIMIT 1) AS alias')
  if (variant === 'ref' || variant === 've') return text
  if (!dict) return text.replaceAll('token USING ~<~', 'token')
  const hits = blocks
    ? 'SELECT unnest(t.ids) AS place_id FROM place_tokens t WHERE t.id=w.id ORDER BY block'
    : 'SELECT place_id FROM place_tokens t WHERE t.id=w.id ORDER BY place_id'
  // Preserve prefix order, including the cut-off within a popular token.
  return text
    .replaceAll(
      /SELECT place_id FROM place_tokens WHERE token LIKE (\$\d+) ORDER BY token USING ~<~,place_id LIMIT 750/g,
      `SELECT place_id FROM (SELECT id FROM place_words WHERE word LIKE $1 ORDER BY word LIMIT 750) w CROSS JOIN LATERAL (${hits} LIMIT 750) x LIMIT 750`,
    )
    .replace(
      'SELECT place_id FROM place_tokens WHERE token=word ORDER BY place_id LIMIT 200',
      `SELECT place_id FROM place_words w CROSS JOIN LATERAL (${hits} LIMIT 200) x WHERE w.word=corrections.word LIMIT 200`,
    )
}
function adapter(raw = false, plans) {
  return {
    async execute(statement) {
      const { sql, params } = dialect.sqlToQuery(statement)
      const text = raw || variant === 'deployed' ? sql : adapt(sql, params)
      if (plans)
        plans.push(
          (await query('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ' + text, params))[0]['QUERY PLAN'],
        )
      return pool.query(text, params)
    },
  }
}
export async function ready() {
  if (variant === 'fast') {
    await query("select similarity('a','a')")
    const [trgm] = await query(
      "select current_setting('pg_trgm.similarity_threshold')::float as cutoff",
    )
    assert(trgm.cutoff <= 0.35)
  }
  const rows = await query(
    "select current_schema() s, 'places'::regclass::oid = ($1||'.places')::regclass::oid ok",
    [schema],
  )
  assert(rows[0].s === schema && rows[0].ok)
}
export const search = (q, raw = false, plans) =>
  searchPlaces(adapter(raw, plans), typeof q === 'string' ? { q } : q)
export const gps = (points, plans) => reversePlaces(adapter(false, plans), { points })
export const coords = [
  [52.214, 21.035],
  [50.08978, 14.40009],
  [48.1421, 17.1],
  [49.18, 20.088],
  [0, 0],
  [90, 179.99],
  [-89.99, -179.99],
  [10.49, -66.84],
  [51.77, 19.47],
  [49.2, 20.07],
]
export const batch = (index) =>
  Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    latitude: coords[index][0] + (i % 10) * 0.001,
    longitude: coords[index][1] + Math.floor(i / 10) * 0.001,
  }))
export async function explain() {
  const plans = []
  await search('Lazien', false, plans)
  await search('Bialowiesik', false, plans)
  await search('Lazienkz', false, plans)
  await gps(batch(0), plans)
  writeFileSync(dir + '/' + variant + '-plans.json', JSON.stringify(plans))
}
