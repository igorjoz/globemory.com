import { sql } from 'drizzle-orm'
import { z } from 'zod'
import type { Database } from './db.js'
import type { PlaceMatch } from '../src/domain/journal.js'

export async function searchPlaces(db: Database, query: unknown) {
  const { q, country } = z
    .object({
      q: z.string().trim().min(2).max(200),
      country: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional(),
    })
    .parse(query)
  const term = q
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
  if (term.length < 2) return []
  const prefix = term.replace(/[!%_]/g, '!$&') + '%'
  const result = await db.execute<PlaceMatch & Record<string, unknown>>(sql`
    WITH matches AS (
      SELECT place_id, bool_or(term = ${term}) AS exact
      FROM place_names WHERE term LIKE ${prefix} ESCAPE '!'
      GROUP BY place_id
    )
    SELECT id AS "geonameId", name, region, country_code AS "countryCode",
      ARRAY[longitude,latitude] AS position
    FROM matches JOIN places ON id = place_id
    ORDER BY exact DESC, (country_code = ${country ?? ''}) DESC, population DESC, id LIMIT 12
  `)
  return result.rows
}

// Restrict the GiST search to a bounding box, then rank by great-circle distance.
// Shift the box at the date line and search all longitudes near the poles.
export async function reversePlaces(db: Database, body: unknown) {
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
  const result = await db.execute(sql`
    WITH boxes AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(boxes)}::jsonb)
        AS b(id text,x float8,y float8,cx float8,dx float8)
    ), nearby AS (
      SELECT b.id AS key,p.*,
        12742 * asin(sqrt(least(1,
          sin(radians(latitude-y)/2)^2 +
          cos(radians(y))*cos(radians(latitude))*sin(radians(longitude-x)/2)^2
        ))) AS km
      FROM boxes b JOIN places p ON point(longitude,latitude)
        <@ box(point(cx-dx,y-0.23),point(cx+dx,y+0.23))
    ), ranked AS (
      SELECT *,row_number() OVER (PARTITION BY key ORDER BY km,id) AS rank
      FROM nearby WHERE km<=25
    )
    SELECT key,id AS "geonameId",name,region,country_code AS "countryCode",
      ARRAY[longitude,latitude] AS position, km, population
    FROM ranked WHERE rank<=3 ORDER BY key,rank
  `)
  return points.map(({ id }) => ({
    id,
    matches: result.rows.filter((r) => r.key === id).map(({ key, ...place }) => place),
  }))
}
