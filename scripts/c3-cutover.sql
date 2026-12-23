-- Run inside the catalog transaction after locking and comparing all three pairs.
-- Keep physical tables for reversal until post-switch verification has finished.
\set ON_ERROR_STOP on
DO $guard$
BEGIN
 IF current_database()<>'globemory' OR to_regnamespace('catalog_c3') IS NULL OR
    to_regnamespace('regional_catalog') IS NOT NULL OR to_regnamespace('incoming_catalog') IS NOT NULL
    OR to_regnamespace('c3_retired') IS NOT NULL OR to_regnamespace('templates') IS NOT NULL
    OR to_regnamespace('c3_writer') IS NOT NULL
 THEN RAISE EXCEPTION 'Unexpected database or pending publication'; END IF;
 IF (SELECT count(*) FROM pg_locks WHERE pid=pg_backend_pid() AND mode='ShareLock' AND granted
     AND relation IN ('public.place_sources'::regclass,'public.place_tokens'::regclass,
       'public.place_names'::regclass,'public.places'::regclass,'public.place_words'::regclass,
       'catalog_c3.sparse_names'::regclass,'catalog_c3.osm_sources'::regclass,
       'catalog_c3.exceptions'::regclass,'catalog_c3.place_tokens'::regclass))<>9
 THEN RAISE EXCEPTION 'Expected the verification transaction'; END IF;
END $guard$;
CREATE SCHEMA templates;
CREATE TABLE templates.place_names (LIKE public.place_names INCLUDING ALL);
CREATE TABLE templates.place_tokens (LIKE public.place_tokens INCLUDING ALL);
CREATE TABLE templates.place_sources (LIKE public.place_sources INCLUDING ALL);
CREATE SCHEMA c3_retired;
ALTER TABLE public.place_names SET SCHEMA c3_retired;
ALTER TABLE public.place_tokens SET SCHEMA c3_retired;
ALTER TABLE public.place_sources SET SCHEMA c3_retired;
CREATE VIEW public.place_names AS TABLE catalog_c3.place_names;
CREATE VIEW public.place_sources AS TABLE catalog_c3.place_sources;
CREATE VIEW public.place_tokens AS
 SELECT token COLLATE "default" token,unnest(ids) place_id FROM catalog_c3.place_tokens;
GRANT SELECT ON public.place_names, public.place_sources, public.place_tokens TO journal_api;
SET LOCAL ROLE journal_api;
SELECT * FROM public.place_names LIMIT 1;
SELECT * FROM public.place_sources LIMIT 1;
SELECT * FROM public.place_tokens LIMIT 1;
RESET ROLE;
