-- psql -v country=POL [-v rollback=1]. Run as the catalog owner.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL max_parallel_workers_per_gather=0;
SET LOCAL lock_timeout='5s';
SET LOCAL search_path=public,pg_catalog;
SELECT 'previous_' || lower(:'country') AS backup
WHERE :'country' ~ '^[A-Z]{3}$' AND EXISTS (SELECT FROM countries WHERE code=:'country') \gset
LOCK places, place_names, place_sources, place_tokens, place_words IN SHARE ROW EXCLUSIVE MODE;
SELECT (SELECT relkind='v' FROM pg_class WHERE oid='public.place_tokens'::regclass) AS c3_only \gset
\if :c3_only
SET LOCAL enable_nestloop=off;
\endif
\if :{?rollback}
ALTER SCHEMA :"backup" RENAME TO regional_catalog;
\endif
CREATE TEMP TABLE target ON COMMIT DROP AS SELECT :'country'::text AS code;
DO $$
DECLARE iso text := (SELECT code FROM target);
BEGIN
  IF to_regclass('europe_ownership.original') IS NOT NULL THEN
    IF EXISTS (SELECT FROM europe_ownership.original o
        WHERE o.target=iso AND NOT EXISTS (SELECT FROM regional_catalog.place_sources s
        WHERE s.source=o.source AND s.place_id=o.id))
    THEN RAISE EXCEPTION 'Restore original ownership before rollback or preserve moved IDs in the refresh'; END IF;
  END IF;
  IF iso='IOA' AND to_regclass('ioa_release.original') IS NOT NULL THEN
    IF EXISTS (SELECT FROM ioa_release.original o
        WHERE NOT EXISTS (SELECT FROM regional_catalog.places p WHERE p.id=o.id))
    THEN RAISE EXCEPTION 'Preserve both island extracts when replacing IOA'; END IF;
  END IF;
  IF iso IN ('FRA','NOR','GBR') AND to_regclass('world_supplements.touched') IS NOT NULL THEN
    IF EXISTS (SELECT FROM world_supplements.touched t WHERE t.country_code=iso
        AND NOT EXISTS (SELECT FROM regional_catalog.places p WHERE p.id=t.id))
    THEN RAISE EXCEPTION 'Preserve the final territorial supplements on replacement'; END IF;
  END IF;
  IF iso IN ('USA','KAS','ATC') AND to_regclass('ao_additions.touched') IS NOT NULL THEN
    IF EXISTS (SELECT FROM ao_additions.touched t WHERE t.country_code=iso
        AND NOT EXISTS (SELECT FROM regional_catalog.places p WHERE p.id=t.id))
    THEN RAISE EXCEPTION 'Preserve the Pacific and atlas supplements on replacement'; END IF;
  END IF;
  IF iso IN ('FRA','NLD') AND to_regclass('american_supplements.touched') IS NOT NULL THEN
    IF EXISTS (SELECT FROM american_supplements.touched t WHERE t.country_code=iso
        AND NOT EXISTS (SELECT FROM regional_catalog.places p WHERE p.id=t.id))
    THEN RAISE EXCEPTION 'Merge the American supplements before replacing their parent country'; END IF;
  END IF;
  IF to_regclass('america_ownership.original') IS NOT NULL THEN
    IF EXISTS (SELECT FROM america_ownership.original o
        WHERE o.target=iso AND NOT EXISTS (SELECT FROM regional_catalog.place_sources s
        WHERE s.source=o.source AND s.place_id=o.id))
    THEN RAISE EXCEPTION 'Restore original ownership before rollback or preserve moved IDs in the refresh'; END IF;
  END IF;
  IF (SELECT code FROM regional_catalog.regional_release) IS DISTINCT FROM iso
    OR EXISTS (SELECT FROM regional_catalog.places WHERE country_code<>iso)
    OR EXISTS (SELECT FROM regional_catalog.places r JOIN places p USING(id) WHERE p.country_code<>iso)
  THEN RAISE EXCEPTION 'Country mismatch'; END IF;
END $$;
\if :{?rollback}
\else
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM regional_catalog.place_sources WHERE source LIKE 'osm:%')
     OR NOT EXISTS (SELECT FROM regional_catalog.place_sources WHERE source LIKE 'gn:%')
     OR EXISTS (SELECT FROM places p JOIN target t ON t.code=p.country_code
                WHERE p.id>0 AND NOT EXISTS (SELECT FROM regional_catalog.places r WHERE r.id=p.id))
     OR EXISTS (SELECT FROM place_sources s JOIN regional_catalog.place_sources r USING(source)
                WHERE s.place_id<>r.place_id)
  THEN RAISE EXCEPTION 'Incomplete catalog or changed identifiers, review before replacing'; END IF;
END $$;
CREATE SCHEMA :"backup";
CREATE TABLE :"backup".regional_release AS TABLE regional_catalog.regional_release;
CREATE TABLE :"backup".places AS SELECT * FROM places WHERE country_code=:'country';
CREATE TABLE :"backup".place_names AS SELECT n.* FROM place_names n JOIN :"backup".places p ON p.id=n.place_id;
CREATE TABLE :"backup".place_tokens AS SELECT n.* FROM place_tokens n JOIN :"backup".places p ON p.id=n.place_id;
CREATE TABLE :"backup".place_sources AS SELECT n.* FROM place_sources n JOIN :"backup".places p ON p.id=n.place_id;
CREATE TABLE :"backup".place_words AS SELECT DISTINCT token AS word FROM :"backup".place_tokens WHERE length(token)>=4;
\endif
\if :{?rollback}
CREATE TEMP TABLE replaced ON COMMIT DROP AS SELECT id FROM places WHERE country_code=:'country';
CREATE UNIQUE INDEX ON replaced(id);
ANALYZE replaced;
CREATE TEMP TABLE old_words ON COMMIT DROP AS
  SELECT DISTINCT token AS word FROM place_tokens JOIN replaced ON place_id=id WHERE length(token)>=4;
\else
-- Reuse the transaction's exact pre-replacement snapshot. Avoid repeated
-- scans of the global catalog for the same few IDs and tokens.
CREATE TEMP TABLE replaced ON COMMIT DROP AS SELECT id FROM :"backup".places;
CREATE UNIQUE INDEX ON replaced(id);
ANALYZE replaced;
CREATE TEMP TABLE old_words ON COMMIT DROP AS TABLE :"backup".place_words;
\endif
ANALYZE old_words;
SELECT to_regnamespace('catalog_c3') IS NOT NULL AS compact \gset
\if :compact
\if :{?rollback}
CREATE TEMP TABLE old_tokens ON COMMIT DROP AS SELECT token FROM public.place_tokens JOIN replaced ON place_id=id;
\else
CREATE TEMP TABLE old_tokens ON COMMIT DROP AS SELECT token FROM :"backup".place_tokens;
\endif
CREATE TEMP TABLE changed_tokens ON COMMIT DROP AS
 SELECT token COLLATE "C" token FROM old_tokens
 UNION SELECT token COLLATE "C" FROM regional_catalog.place_tokens;
CREATE UNIQUE INDEX ON changed_tokens(token);
ANALYZE changed_tokens;
\endif
\if :c3_only
CREATE TEMP VIEW removed AS TABLE replaced;
CREATE TEMP VIEW incoming AS TABLE regional_catalog.places;
CREATE TEMP VIEW names AS TABLE regional_catalog.place_names;
CREATE TEMP VIEW sources AS TABLE regional_catalog.place_sources;
CREATE TEMP VIEW tokens AS TABLE regional_catalog.place_tokens;
CALL c3_writer.apply_batch();
DROP VIEW removed,incoming,names,sources,tokens;
\else
DELETE FROM place_tokens USING replaced WHERE place_id=id;
DELETE FROM place_sources USING replaced WHERE place_id=id;
DELETE FROM place_names USING replaced WHERE place_id=id;
DELETE FROM places USING replaced WHERE places.id=replaced.id;
INSERT INTO places SELECT * FROM regional_catalog.places;
INSERT INTO place_names SELECT * FROM regional_catalog.place_names;
INSERT INTO place_sources SELECT * FROM regional_catalog.place_sources;
INSERT INTO place_tokens SELECT * FROM regional_catalog.place_tokens;
INSERT INTO place_words SELECT * FROM regional_catalog.place_words ON CONFLICT DO NOTHING;
DELETE FROM place_words w USING old_words o WHERE w.word=o.word
  -- Keep the existence probe correlated with the small old_words set.
  AND NOT EXISTS (SELECT FROM place_tokens WHERE token=o.word OFFSET 0);
\if :compact
DELETE FROM catalog_c3.sparse_names USING replaced WHERE place_id=id;
DELETE FROM catalog_c3.osm_sources USING replaced WHERE place_id=id;
DELETE FROM catalog_c3.exceptions USING replaced WHERE place_id=id;
INSERT INTO catalog_c3.sparse_names SELECT term,place_id,nullif(aliases,'[]') FROM regional_catalog.place_names;
INSERT INTO catalog_c3.osm_sources SELECT split_part(source,':',3)::bigint,place_id,split_part(source,':',2)::char(1)
 FROM regional_catalog.place_sources WHERE source ~ '^osm:[nwr]:[0-9]+$';
INSERT INTO catalog_c3.exceptions SELECT * FROM regional_catalog.place_sources
 WHERE source !~ '^osm:[nwr]:[0-9]+$' AND source<>'gn:'||place_id;
DELETE FROM catalog_c3.place_tokens t USING changed_tokens c WHERE t.token=c.token;
INSERT INTO catalog_c3.place_tokens
 SELECT token,block,array_agg(place_id ORDER BY place_id) FROM (
 SELECT c.token,t.place_id,((row_number() OVER (PARTITION BY c.token ORDER BY t.place_id)-1)/1024)::int block
 FROM public.place_tokens t JOIN changed_tokens c ON t.token COLLATE "C"=c.token
 ) a GROUP BY token,block;
\endif
\endif
DROP TABLE regional_catalog.place_words, regional_catalog.place_tokens, regional_catalog.place_names,
  regional_catalog.place_sources, regional_catalog.places, regional_catalog.regional_release;
DROP SCHEMA regional_catalog;
COMMIT;
ANALYZE places;
\if :c3_only
ANALYZE catalog_c3.sparse_names;
ANALYZE catalog_c3.place_tokens;
\else
ANALYZE place_names;
ANALYZE place_tokens;
\endif
ANALYZE place_words;
