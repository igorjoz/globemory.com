\set ON_ERROR_STOP on
-- Disposable rehearsal database only. Preserve empty, indexed templates for staging and recovery.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'c3_rehearsal' THEN RAISE EXCEPTION 'Lab only'; END IF;
END $$;
CREATE SCHEMA templates;
CREATE TABLE templates.place_names (LIKE public.place_names INCLUDING ALL);
CREATE TABLE templates.place_tokens (LIKE public.place_tokens INCLUDING ALL);
CREATE TABLE templates.place_sources (LIKE public.place_sources INCLUDING ALL);
DROP TABLE public.place_names, public.place_tokens, public.place_sources;
CREATE VIEW public.place_names AS TABLE catalog_c3.place_names;
CREATE VIEW public.place_sources AS TABLE catalog_c3.place_sources;
CREATE VIEW public.place_tokens AS
 SELECT token COLLATE "default" token,unnest(ids) place_id FROM catalog_c3.place_tokens;
GRANT SELECT ON public.place_names, public.place_sources, public.place_tokens TO journal_api;
COMMIT;
