import { sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import type { Database } from './db.js'
import type { PlaceMatch } from '../src/domain/journal.js'

type Correction = { input: string; word: string; weight: number }
type Reader = Pick<Database, 'execute'>

// Cache only dictionary lookups, never places, GPS coordinates or user results.
// The snapshot and the lookup share a read-only repeatable-read transaction.
// Any committed write can invalidate the cache, even outside the catalog.
const dictionaries = new WeakMap<Database, Map<string, Promise<Correction[]>>>()

async function dictionary(db: Database, tx: Reader, inputs: string[], lookup: SQL) {
  const {
    rows: [state],
  } = await tx.execute<{ version: string }>(sql`
    SELECT pg_current_snapshot()::text || '/' || pg_relation_filenode('word_similarity') AS version
  `)
  const key = JSON.stringify([state.version, inputs])
  let entries = dictionaries.get(db)
  if (!entries) {
    entries = new Map()
    dictionaries.set(db, entries)
  }
  let pending = entries.get(key)
  if (!pending) {
    // Limit memory even if all searches are distinct. Share concurrent misses.
    if (entries.size >= 256) entries.delete(entries.keys().next().value!)
    pending = tx.execute<Correction>(lookup).then((result) => result.rows)
    entries.set(key, pending)
    try {
      return await pending
    } catch (error) {
      if (entries.get(key) === pending) entries.delete(key)
      throw error
    }
  }
  return pending
}

export async function searchPlaces(
  db: Database,
  query: unknown,
  compact = process.env.CATALOG_C3 === '1',
) {
  const { q, country, lang } = z
    .object({
      q: z.string().trim().min(2).max(200),
      country: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional(),
      lang: z.enum(['pl', 'en']).default('en'),
    })
    .parse(query)
  const term = q
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  const words = [...new Set(term.split(' ').filter((w) => w.length >= 2))]
  if (!words.length) return []
  // The token index supplies candidates. All words must agree with one alias
  // or its location, so unrelated aliases cannot combine into a false hit.
  const prefixes = term.split(' ').map((_, i, all) => all.slice(0, i + 1).join(' '))
  const candidates = words.slice(0, 8).map((word) =>
    compact
      ? sql`
    (SELECT unnest(ids) AS place_id FROM catalog_c3.place_tokens WHERE token LIKE ${word + '%'} ORDER BY token,block LIMIT 750)
  `
      : sql`
    (SELECT place_id FROM place_tokens WHERE token LIKE ${word + '%'} ORDER BY token USING ~<~,place_id LIMIT 750)
  `,
  )
  const fuzzy = words.filter((w) => w.length >= 4).slice(0, 4)
  const swaps = fuzzy.flatMap((input) => {
    const letters = Array.from(input)
    return letters.slice(1).map((next, i) => ({
      input,
      word: [...letters.slice(0, i), next, letters[i], ...letters.slice(i + 2)].join(''),
    }))
  })
  const names = compact ? sql`catalog_c3.place_names` : sql`place_names`
  const hits = compact
    ? sql`SELECT unnest(ids) AS place_id FROM catalog_c3.place_tokens WHERE token=word COLLATE "C" ORDER BY block LIMIT 200`
    : sql`SELECT place_id FROM place_tokens WHERE token=word LIMIT 200`
  const original = sql`SELECT word FROM place_words ORDER BY word <-> input LIMIT 12`
  // Preserve the GiST selection if a tie straddles the original cutoff.
  const nearest = compact
    ? sql`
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
    (SELECT word FROM place_words WHERE (SELECT tied FROM boundary) ORDER BY word <-> input LIMIT 12)
  `
    : original
  for (const retry of [false, true]) {
    const corrections = retry
      ? sql`
    WITH transposed AS MATERIALIZED (
      SELECT input,word,2 AS weight FROM jsonb_to_recordset(${JSON.stringify(swaps)}::jsonb) AS swap(input text,word text)
      JOIN place_words USING(word) WHERE input<>word
    )
    SELECT * FROM transposed
    UNION ALL SELECT input,word,1 FROM (
      SELECT unnest(${sql.param(fuzzy)}::text[]) AS input EXCEPT SELECT input FROM transposed
    ) missing CROSS JOIN LATERAL (
      ${nearest}
    ) near WHERE similarity(word,input)>=0.35 AND word<>input
    `
      : sql`SELECT NULL::text AS input,NULL::text AS word,1 AS weight WHERE false`
    const score =
      compact && !retry && words.length === 1
        ? sql`
    CROSS JOIN LATERAL (
      SELECT CASE WHEN ${words[0]}::text=ANY(string_to_array(n.term,' ')) THEN 5 ELSE 4 END AS total
    ) score WHERE strpos(' '||n.term,' '||${words[0]}::text)>0
    `
        : sql`
    CROSS JOIN LATERAL (
      SELECT min(points) AS weakest, sum(points) AS total, max(points) AS strongest
      FROM (SELECT CASE
        WHEN w=ANY(string_to_array(n.term,' ')) THEN 5
        WHEN strpos(' '||n.term,' '||w)>0 THEN 4
        WHEN w=ANY(string_to_array(p.context,' ')) THEN 3
        ELSE coalesce((SELECT max(weight) FROM corrections WHERE input=w AND word=ANY(string_to_array(n.term,' '))),0) END AS points FROM unnest(${sql.param(words)}::text[]) w) quality
    ) score WHERE weakest>0 AND (strongest>=4 OR weakest<=2)
    `
    const rank = (reader: Reader, corrections: SQL) =>
      reader.execute<PlaceMatch & Record<string, unknown>>(sql`
  WITH corrections AS MATERIALIZED (${corrections}), candidates AS MATERIALIZED (
    SELECT place_id FROM ${names} WHERE term=ANY(${sql.param(prefixes)}::text[])
    UNION ${sql.join(candidates, sql` UNION `)}
    UNION SELECT place_id FROM corrections CROSS JOIN LATERAL
      (${hits}) hits
  ), ranked AS (
    SELECT p.*, n.term, n.aliases, score.*
    FROM candidates c JOIN places p ON p.id=c.place_id
    JOIN ${names} n ON n.place_id=p.id
    ${score}
  ), best AS (
    SELECT DISTINCT ON (id) *,term=${term} AS exact FROM ranked
    ORDER BY id,term=${term} DESC,total DESC,length(term),term
  )
  SELECT id AS "placeId",CASE WHEN id>0 THEN id END AS "geonameId",name,region,kind,city,
    (SELECT value->>1 FROM jsonb_array_elements(aliases::jsonb)
     ORDER BY (value->>0=${lang}) DESC LIMIT 1) AS alias,
    country_code AS "countryCode",ARRAY[longitude,latitude] AS position
  FROM best ORDER BY exact DESC,total DESC,(country_code=${country ?? ''}) DESC,
    (kind='nationalPark') DESC,population DESC,(id>0) DESC,id LIMIT 12
  `)
    const result =
      compact && retry
        ? await db.transaction(
            async (tx) => {
              const selected = await dictionary(db, tx, fuzzy, corrections)
              return rank(
                tx,
                sql`SELECT * FROM jsonb_to_recordset(${JSON.stringify(selected)}::jsonb)
            AS c(input text, word text, weight int)`,
              )
            },
            { isolationLevel: 'repeatable read', accessMode: 'read only' },
          )
        : await rank(db, corrections)
    if (result.rows.length || !fuzzy.length)
      return result.rows.map((row) => ({
        ...row,
        geonameId: row.geonameId ?? undefined,
        alias: row.alias || undefined,
      }))
  }
  return []
}
// Restrict the GiST search to a bounding box, then rank by great-circle distance.
// Shift the box at the date line and search all longitudes near the poles.
export async function reversePlaces(
  db: Database,
  body: unknown,
  compact = process.env.CATALOG_C3 === '1',
) {
  const { points } = z
    .object({
      points: z
        .array(
          z.object({
            id: z.string().min(1).max(64),
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
          }),
        )
        .min(1)
        .max(100),
    })
    .parse(body)
  const boxes = points.flatMap(({ id, latitude: y, longitude: x }) => {
    const dx =
      Math.abs(y) >= 89.77
        ? 180
        : Math.min(180, 0.23 / Math.cos(((Math.abs(y) + 0.23) * Math.PI) / 180))
    return [x, ...(x - dx < -180 ? [x + 360] : []), ...(x + dx > 180 ? [x - 360] : [])].map(
      (cx) => ({ id, x, y, cx, dx }),
    )
  })
  // The regional context is only used in text search. Skip it in the GPS
  // materialization and discard POIs outside the 2 km latitude band early.
  const columns = compact
    ? sql`p.id,p.kind,p.name,p.city,p.region,p.country_code,p.longitude,p.latitude,p.population`
    : sql`p.*`
  const localFilter = compact ? sql`WHERE p.kind='settlement' OR abs(p.latitude-y)<=0.019` : sql``
  const run = (reader: Reader) =>
    reader.execute<
      PlaceMatch & { key: string; km: number; population: number } & Record<string, unknown>
    >(sql`
    WITH boxes AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(boxes)}::jsonb)
        AS b(id text,x float8,y float8,cx float8,dx float8)
    ), local_hits AS MATERIALIZED (
      SELECT b.id AS key,${columns},
        12742 * asin(sqrt(least(1,
          sin(radians(latitude-y)/2)^2 +
          cos(radians(y))*cos(radians(latitude))*sin(radians(longitude-x)/2)^2
        ))) AS km
      FROM boxes b JOIN places p ON point(longitude,latitude)
        <@ box(point(cx-(CASE WHEN dx=180 THEN dx ELSE dx/5 END),y-0.046),point(cx+(CASE WHEN dx=180 THEN dx ELSE dx/5 END),y+0.046))
      ${localFilter}
    ), covered AS (
      SELECT key FROM local_hits WHERE kind='settlement' AND km<=5 GROUP BY key HAVING count(*)>=3
    ), nearby AS (
      SELECT * FROM local_hits WHERE kind<>'settlement' OR key IN (SELECT key FROM covered)
      UNION ALL
      SELECT b.id AS key,${columns},
        12742 * asin(sqrt(least(1,
          sin(radians(latitude-y)/2)^2 +
          cos(radians(y))*cos(radians(latitude))*sin(radians(longitude-x)/2)^2
        ))) AS km
      FROM boxes b JOIN places p ON point(longitude,latitude)
        <@ box(point(cx-dx,y-0.23),point(cx+dx,y+0.23))
      WHERE p.kind='settlement' AND b.id NOT IN (SELECT key FROM covered)
    ), ranked AS (
      SELECT *,row_number() OVER (PARTITION BY key,(kind='settlement') ORDER BY km,id) AS rank
      FROM nearby WHERE km<=CASE WHEN kind='settlement' THEN 25 ELSE 2 END
    )
    SELECT key,id AS "placeId",CASE WHEN id>0 THEN id END AS "geonameId",kind,city,name,region,country_code AS "countryCode",
      ARRAY[longitude,latitude] AS position, km, population
    FROM ranked WHERE rank<=3 ORDER BY key,(kind='settlement') DESC,rank
  `)
  // The box selectivity estimate triggers JIT for a short request. Scope
  // this to the transaction so the connection pool keeps its normal settings.
  const result = compact
    ? await db.transaction(
        async (tx) => {
          await tx.execute(sql`SET LOCAL jit = off`)
          return run(tx)
        },
        { accessMode: 'read only' },
      )
    : await run(db)
  return points.map(({ id }) => ({
    id,
    matches: result.rows
      .filter((r) => r.key === id)
      .map(({ key, geonameId, ...place }) => ({ ...place, geonameId: geonameId ?? undefined })),
  }))
}
