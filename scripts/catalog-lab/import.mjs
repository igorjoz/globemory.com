import { pool, variant as v, measure, schema, dir, sizes, tables } from './common.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const dict = ['b', 'c', 'd', 'plus'].includes(v),
  blocks = ['c', 'd', 'plus'].includes(v),
  compact = v === 'd'
const extra = ['direct', 'fast', 'plus'].includes(v)
const decoded = ['direct', 'fast'].includes(v)
  ? 'select token,unnest(ids) place_id from place_tokens'
  : blocks
    ? 'select word as token,unnest(ids) place_id from place_tokens join place_words using(id)'
    : dict
      ? 'select word as token,place_id from place_tokens join place_words using(id)'
      : 'table place_tokens'
const logical = {
  place_tokens: decoded,
  place_words: 'select word from place_words where length(word)>=4',
}
const checks = []
async function verify(label) {
  for (const name of tables) {
    const cols = {
      places: 'id,name,region,country_code,longitude,latitude,population,kind,city,context',
      place_sources: 'source,place_id',
      place_names: 'term,place_id,aliases',
      place_tokens: 'token,place_id',
      place_words: 'word',
    }[name]
    const key = {
      places: ['id'],
      place_sources: ['source'],
      place_tokens: ['token', 'place_id'],
      place_words: ['word'],
      place_names: ['term', 'place_id'],
    }[name]
    const fields = cols.split(',')
    const join = key
      .map((k) =>
        ['word', 'token', 'source', 'term'].includes(k)
          ? 'l.' + k + ' COLLATE "C"=r.' + k + ' COLLATE "C"'
          : 'l.' + k + '=r.' + k,
      )
      .join(' AND ')
    const diff = fields
      .filter((k) => !key.includes(k))
      .map((k) => 'l.' + k + ' IS DISTINCT FROM r.' + k)
    // FULL JOIN checks both directions. Count logical keys as well for array-backed postings.
    const sql = `WITH lhs AS (${logical[name] ?? 'table ' + name})
 SELECT count(*)::int n FROM lhs l FULL JOIN public.${name} r ON ${join}
 WHERE l.${key[0]} IS NULL OR r.${key[0]} IS NULL ${diff.length ? 'OR ' + diff.join(' OR ') : ''}`
    const client = await pool.connect()
    let rows
    try {
      await client.query(
        "BEGIN READ ONLY; SET LOCAL work_mem='64MB'; SET LOCAL enable_mergejoin=off; SET LOCAL max_parallel_workers_per_gather=0",
      )
      rows = (await client.query(sql)).rows
      if ((blocks || ['direct', 'fast'].includes(v)) && name === 'place_tokens') {
        const n = await client.query(
          'SELECT (SELECT sum(cardinality(ids)) FROM place_tokens)=(SELECT count(*) FROM public.place_tokens) ok',
        )
        assert(n.rows[0].ok)
      }
      await client.query('COMMIT')
    } finally {
      client.release(true)
    }
    checks.push({ label, name, n: rows[0].n })
    console.log(label, name, rows[0].n)
    assert.equal(rows[0].n, 0)
  }
}
const places = compact ? 'compact_places' : 'places',
  names = compact || extra ? 'sparse_names' : 'place_names'
const copyMeta =
  compact || extra
    ? `
DELETE FROM osm_sources USING removed WHERE place_id=id;
DELETE FROM exceptions USING removed WHERE place_id=id;
INSERT INTO osm_sources SELECT split_part(source,':',3)::bigint,place_id,split_part(source,':',2)::char(1) FROM lab_sk.place_sources WHERE source ~ '^osm:[nwr]:[0-9]+$';
INSERT INTO exceptions SELECT * FROM lab_sk.place_sources WHERE source !~ '^osm:[nwr]:[0-9]+$' AND source<>'gn:'||place_id;
${
  extra
    ? 'INSERT INTO places SELECT * FROM lab_sk.places;'
    : `INSERT INTO contexts
SELECT (select coalesce(max(context_id),0) from contexts)+row_number() over(),context
FROM (SELECT context FROM lab_sk.places EXCEPT SELECT context FROM contexts) n;
INSERT INTO compact_places SELECT id,name,region,country_code,longitude,latitude,population,kind,city,context_id FROM lab_sk.places JOIN contexts USING(context);
DELETE FROM contexts c WHERE NOT EXISTS (SELECT FROM compact_places p WHERE p.context_id=c.context_id);`
}
INSERT INTO sparse_names SELECT term,place_id,nullif(aliases,'[]') FROM lab_sk.place_names;
`
    : `
DELETE FROM place_sources USING removed WHERE place_id=id;
INSERT INTO place_sources SELECT * FROM lab_sk.place_sources;
INSERT INTO places SELECT * FROM lab_sk.places;
INSERT INTO place_names SELECT * FROM lab_sk.place_names;`
const tokenSQL = ['direct', 'fast'].includes(v)
  ? `
CREATE TEMP TABLE touched ON COMMIT DROP AS
SELECT token COLLATE "C" token FROM lab_sk.place_tokens UNION SELECT token COLLATE "C" FROM old_tokens;
CREATE UNIQUE INDEX ON touched(token);
ANALYZE touched;
CREATE TEMP TABLE rebuilt ON COMMIT DROP AS
SELECT token,place_id FROM (SELECT token,unnest(ids) place_id FROM place_tokens JOIN touched USING(token)) remaining
WHERE NOT EXISTS (SELECT FROM removed WHERE removed.id=remaining.place_id)
UNION ALL SELECT token COLLATE "C",place_id FROM lab_sk.place_tokens;
DELETE FROM place_tokens USING touched WHERE place_tokens.token=touched.token;
INSERT INTO place_tokens SELECT token,block,array_agg(place_id ORDER BY place_id) FROM
(SELECT *, ((row_number() over(partition by token order by place_id)-1)/1024)::int block FROM rebuilt) a GROUP BY token,block;
INSERT INTO place_words SELECT * FROM lab_sk.place_words ON CONFLICT DO NOTHING;
SET LOCAL enable_nestloop=off;
DELETE FROM place_words w WHERE word COLLATE "C" IN (SELECT token FROM touched) AND NOT EXISTS (SELECT FROM place_tokens WHERE token=w.word COLLATE "C");`
  : dict
    ? `
INSERT INTO place_words(word) SELECT DISTINCT token COLLATE "C" FROM lab_sk.place_tokens ON CONFLICT DO NOTHING;
CREATE TEMP TABLE touched ON COMMIT DROP AS
SELECT id FROM place_words WHERE word IN
(SELECT token COLLATE "C" FROM lab_sk.place_tokens UNION SELECT token COLLATE "C" FROM old_tokens);
CREATE UNIQUE INDEX ON touched(id);
ANALYZE touched;
${
  blocks
    ? `
CREATE TEMP TABLE rebuilt ON COMMIT DROP AS
SELECT id,place_id FROM (SELECT id,unnest(ids) place_id FROM place_tokens JOIN touched USING(id)) remaining
WHERE NOT EXISTS (SELECT FROM removed WHERE removed.id=remaining.place_id)
UNION ALL SELECT w.id,t.place_id FROM lab_sk.place_tokens t JOIN place_words w ON w.word=t.token COLLATE "C";
DELETE FROM place_tokens USING touched WHERE place_tokens.id=touched.id;
INSERT INTO place_tokens SELECT id,block,array_agg(place_id ORDER BY place_id) FROM
(SELECT *, ((row_number() over(partition by id order by place_id)-1)/1024)::int block FROM rebuilt) a GROUP BY id,block;`
    : `
DELETE FROM place_tokens USING removed WHERE place_id=removed.id;
INSERT INTO place_tokens SELECT w.id,t.place_id FROM lab_sk.place_tokens t JOIN place_words w ON w.word=t.token COLLATE "C";`
}
DELETE FROM place_words w USING touched t WHERE t.id=w.id AND NOT EXISTS (SELECT FROM place_tokens WHERE id=w.id);
`
    : `
DELETE FROM place_tokens USING removed WHERE place_id=removed.id;
INSERT INTO place_tokens SELECT * FROM lab_sk.place_tokens;
INSERT INTO place_words SELECT * FROM lab_sk.place_words ON CONFLICT DO NOTHING;
-- Avoid thousands of individual GiST equality scans after a fresh build.
ANALYZE old_tokens;
SET LOCAL enable_nestloop=off;
DELETE FROM place_words w WHERE word IN (SELECT token FROM old_tokens) AND NOT EXISTS (SELECT FROM place_tokens WHERE token=w.word);`
const refresh = `
CREATE TEMP TABLE removed ON COMMIT DROP AS SELECT id FROM ${places} WHERE country_code='SVK';
CREATE UNIQUE INDEX ON removed(id);
ANALYZE removed;
CREATE TEMP TABLE old_tokens ON COMMIT DROP AS SELECT token FROM (${decoded}) t JOIN removed r ON t.place_id=r.id;
DELETE FROM ${names} USING removed WHERE place_id=id;
DELETE FROM ${places} USING removed WHERE ${places}.id=removed.id;
${copyMeta}
${tokenSQL}`
try {
  assert(schema === 'lab_' + v)
  assert(['ref', 'a', 'b', 'c', 'd', 'plus', 'direct', 'fast'].includes(v))
  const db = await pool.connect()
  try {
    const guard = await db.query(
      'SELECT current_schema() s,(select code from lab_sk.regional_release) code',
    )
    assert.deepEqual(guard.rows, [{ s: schema, code: 'SVK' }])
    // No public fallback for any write, even if a lab table is missing.
    await db.query('SET search_path=' + schema + ',pg_catalog')
    const expected = Number((await db.query('SELECT count(*) n FROM lab_sk.places')).rows[0].n)
    const previous = Number(
      (await db.query('SELECT count(*) n FROM previous_svk.places')).rows[0].n,
    )
    assert(previous > 0 && expected > previous)
    const full = process.argv.includes('--full')
    if (process.argv.includes('--check')) {
      await verify('before')
      writeFileSync(dir + '/' + v + '-before.json', JSON.stringify(checks))
      process.exit(0)
    }
    if (full) await verify('before')
    await db.query('BEGIN')
    // Simulate cancellation after the first destructive statement.
    await db.query(`DELETE FROM ${places} WHERE country_code='SVK'`)
    await db.query('ROLLBACK')
    const count = async () =>
      Number((await db.query("select count(*) n from places where country_code='SVK'")).rows[0].n)
    assert.equal(await count(), expected)
    for (const phase of ['reload', 'repeat']) {
      await measure(phase, () => db.query('BEGIN;' + refresh + 'COMMIT;'))
      assert.equal(await count(), expected)
    }
    // Test a committed regional rollback, then restore the verified artifact.
    const committedSize = await sizes()
    await measure('rollback', () =>
      db.query('BEGIN;' + refresh.replaceAll('lab_sk.', 'previous_svk.') + 'COMMIT;'),
    )
    assert.equal(await count(), previous)
    const lost = await db.query(
      'SELECT count(*)::int n FROM (SELECT * FROM previous_svk.places EXCEPT SELECT * FROM places) differences',
    )
    assert.equal(lost.rows[0].n, 0)
    await measure('restore', () => db.query('BEGIN;' + refresh + 'COMMIT;'))
    assert.equal(await count(), expected)
    writeFileSync(dir + '/' + v + '-updated.json', JSON.stringify(committedSize))
    // Exercise creation/removal of a new word and a shared word, then undo both.
    await db.query('BEGIN')
    const test = await db.query(
      `SELECT token FROM lab_sk.place_tokens GROUP BY token HAVING count(*)>10 ORDER BY count(*) DESC LIMIT 1`,
    )
    const token = test.rows[0].token
    const probe = async () =>
      (await db.query(`select count(*)::int n from (${decoded}) t where token=$1`, [token])).rows[0]
        .n
    const n = await probe()
    await db.query('CREATE TEMP TABLE input_tokens ON COMMIT DROP AS TABLE lab_sk.place_tokens')
    await db.query('DELETE FROM input_tokens WHERE token=$1', [token])
    await db.query("INSERT INTO input_tokens VALUES('zzlabtemporaryword',7521878)")
    await db.query(
      refresh
        .replaceAll('lab_sk.place_tokens', 'input_tokens')
        .replace(
          'SELECT * FROM lab_sk.place_words',
          "SELECT * FROM lab_sk.place_words UNION SELECT 'zzlabtemporaryword'",
        ),
    )
    const left = await probe()
    assert(left > 0 && left < n)
    assert.equal(
      (await db.query("select count(*)::int n from place_words where word='zzlabtemporaryword'"))
        .rows[0].n,
      1,
    )
    await db.query('ROLLBACK')
    assert.equal(await probe(), n)
    assert.equal(
      (await db.query("select count(*)::int n from place_words where word='zzlabtemporaryword'"))
        .rows[0].n,
      0,
    )
  } finally {
    db.release()
  }
  await verify('after')
  writeFileSync(dir + '/' + v + '-verified.json', JSON.stringify({ checks, after: await sizes() }))
} finally {
  await pool.end()
}
