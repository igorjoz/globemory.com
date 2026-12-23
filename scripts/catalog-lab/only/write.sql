-- Recreate a full regional package from the isolated clone; exercise actual refresh and rollback.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_database()<>'c3_rehearsal' OR to_regnamespace('c3_writer') IS NULL
 THEN RAISE EXCEPTION 'Isolated compact rehearsal only'; END IF;
END $$;
SELECT code AS chosen, 'previous_'||lower(code) AS saved FROM countries
 WHERE code=:'country' AND code ~ '^[A-Z]{3}$' \gset
SELECT to_regnamespace(:'saved') IS NOT NULL AS has_saved \gset
\if :has_saved
ALTER SCHEMA :"saved" RENAME TO rehearsal_saved;
\endif
CREATE SCHEMA regional_catalog;
CREATE TABLE regional_catalog.regional_release(code text PRIMARY KEY);
INSERT INTO regional_catalog.regional_release VALUES (:'chosen');
CREATE TABLE regional_catalog.places AS SELECT * FROM public.places WHERE country_code=:'chosen';
ALTER TABLE regional_catalog.places ADD PRIMARY KEY(id);
ANALYZE regional_catalog.places;
CREATE TABLE regional_catalog.place_names AS SELECT n.* FROM public.place_names n JOIN regional_catalog.places p ON n.place_id=p.id;
CREATE TABLE regional_catalog.place_sources AS SELECT n.* FROM public.place_sources n JOIN regional_catalog.places p ON n.place_id=p.id;
CREATE TABLE regional_catalog.place_tokens AS SELECT n.* FROM public.place_tokens n JOIN regional_catalog.places p ON n.place_id=p.id;
CREATE TABLE regional_catalog.place_words AS SELECT DISTINCT token AS word FROM regional_catalog.place_tokens WHERE length(token)>=4;
ANALYZE regional_catalog.place_names;
ANALYZE regional_catalog.place_sources;
ANALYZE regional_catalog.place_tokens;
COMMIT;
