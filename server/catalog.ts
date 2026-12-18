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
