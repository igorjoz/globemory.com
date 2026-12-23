-- Only after the entire view export and live API snapshot agree with pre-cutover data.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL search_path=public,pg_catalog;
LOCK public.places, public.place_words, catalog_c3.sparse_names, catalog_c3.place_tokens,
     catalog_c3.osm_sources, catalog_c3.exceptions IN SHARE MODE;
DO $guard$
BEGIN
 IF current_database()<>'globemory' OR to_regprocedure('c3_writer.apply_batch()') IS NULL
 OR to_regprocedure('c3_writer.global_release(boolean)') IS NULL
 OR (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace
     AND relname IN ('place_names','place_sources','place_tokens') AND relkind='v'
     AND has_table_privilege('journal_api',oid,'SELECT'))<>3
 OR (SELECT count(*) FROM pg_class WHERE relnamespace='c3_retired'::regnamespace
     AND relname IN ('place_names','place_sources','place_tokens') AND relkind='r')<>3
 OR to_regnamespace('regional_catalog') IS NOT NULL OR to_regnamespace('incoming_catalog') IS NOT NULL
 OR EXISTS(SELECT FROM trip_stops t WHERE t.place_id IS NOT NULL AND NOT EXISTS
    (SELECT FROM places p WHERE p.id=t.place_id))
 THEN RAISE EXCEPTION 'Catalog is not ready to retire the old copies'; END IF;
END $guard$;
SELECT sum(pg_total_relation_size(oid)) AS retiring_bytes FROM pg_class
 WHERE relnamespace='c3_retired'::regnamespace AND relkind='r';
DROP TABLE c3_retired.place_names, c3_retired.place_sources, c3_retired.place_tokens;
DROP SCHEMA c3_retired;
COMMIT;
