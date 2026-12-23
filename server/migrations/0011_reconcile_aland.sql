-- Catalog-first installations have a later migration timestamp and skip 0008.
-- Replaying the data move is a no-op once ALD has been retired.
-- Åland is part of Finland in the atlas. Move every reference before retiring its code.
INSERT INTO visited_countries (user_id, country_code, years, year)
SELECT user_id, 'FIN', years, year FROM visited_countries WHERE country_code = 'ALD'
ON CONFLICT (user_id, country_code) DO UPDATE SET
  years = ARRAY(
    SELECT DISTINCT y FROM unnest(visited_countries.years || excluded.years) AS y ORDER BY y
  ),
  year = greatest(visited_countries.year, excluded.year),
  version = gen_random_uuid();
--> statement-breakpoint
DELETE FROM visited_countries WHERE country_code = 'ALD';
--> statement-breakpoint
-- Keep both notes. The merged plan stays active if either one was.
INSERT INTO country_plans (user_id, country_code, note, completed_at)
SELECT user_id, 'FIN', note, completed_at FROM country_plans WHERE country_code = 'ALD'
ON CONFLICT (user_id, country_code) DO UPDATE SET
  note = concat_ws(E'\n\n', nullif(country_plans.note, ''), nullif(excluded.note, '')),
  completed_at = CASE
    WHEN country_plans.completed_at IS NOT NULL AND excluded.completed_at IS NOT NULL
    THEN greatest(country_plans.completed_at, excluded.completed_at)
  END,
  version = gen_random_uuid();
--> statement-breakpoint
DELETE FROM country_plans WHERE country_code = 'ALD';
--> statement-breakpoint
-- A new version makes tabs holding the old code reload before saving.
UPDATE trips SET version = gen_random_uuid()
WHERE id IN (SELECT trip_id FROM trip_stops WHERE country_code = 'ALD');
--> statement-breakpoint
UPDATE trip_stops SET country_code = 'FIN' WHERE country_code = 'ALD';
--> statement-breakpoint
UPDATE places SET country_code = 'FIN' WHERE country_code = 'ALD';
--> statement-breakpoint
DELETE FROM countries WHERE code = 'ALD';
