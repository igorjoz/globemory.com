-- Only before finalization, with publications still paused.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK public.places,public.place_words,catalog_c3.sparse_names,catalog_c3.place_tokens,
 catalog_c3.osm_sources,catalog_c3.exceptions IN SHARE MODE;
DO $$ BEGIN
 IF current_database()<>'globemory' OR to_regnamespace('c3_retired') IS NULL
 THEN RAISE EXCEPTION 'No pending cutover'; END IF;
END $$;
DROP VIEW public.place_names, public.place_sources, public.place_tokens;
ALTER TABLE c3_retired.place_names SET SCHEMA public;
ALTER TABLE c3_retired.place_sources SET SCHEMA public;
ALTER TABLE c3_retired.place_tokens SET SCHEMA public;
DROP SCHEMA c3_retired;
DROP PROCEDURE c3_writer.apply_batch(), c3_writer.global_release(boolean);
DROP SCHEMA c3_writer;
DROP TABLE templates.place_names,templates.place_sources,templates.place_tokens;
DROP SCHEMA templates;
COMMIT;
