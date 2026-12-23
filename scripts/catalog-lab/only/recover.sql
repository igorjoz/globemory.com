\set ON_ERROR_STOP on
-- Rebuild the legacy tables independently of the pre-switch dump.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'c3_rehearsal' THEN RAISE EXCEPTION 'Lab only'; END IF;
END $$;
LOCK places, place_words, catalog_c3.sparse_names, catalog_c3.osm_sources,
 catalog_c3.exceptions,catalog_c3.place_tokens IN SHARE MODE;
DROP VIEW public.place_names, public.place_sources, public.place_tokens;
CREATE TABLE public.place_names (LIKE templates.place_names INCLUDING ALL);
CREATE TABLE public.place_sources (LIKE templates.place_sources INCLUDING ALL);
CREATE TABLE public.place_tokens (LIKE templates.place_tokens INCLUDING ALL);
ALTER TABLE place_names RENAME CONSTRAINT place_names_pkey TO place_names_term_place_id_pk;
ALTER TABLE place_tokens RENAME CONSTRAINT place_tokens_pkey TO place_tokens_token_place_id_pk;
ALTER INDEX place_names_place_id_idx RENAME TO place_alias_id;
ALTER INDEX place_names_term_idx RENAME TO place_prefix;
ALTER INDEX place_tokens_token_idx RENAME TO token_prefix;
ALTER TABLE place_names ADD CONSTRAINT place_names_place_id_places_id_fk
 FOREIGN KEY(place_id) REFERENCES places(id) ON DELETE CASCADE;
INSERT INTO place_names TABLE catalog_c3.place_names;
INSERT INTO place_sources TABLE catalog_c3.place_sources;
INSERT INTO place_tokens SELECT token,unnest(ids) FROM catalog_c3.place_tokens;
GRANT SELECT ON place_names,place_sources,place_tokens TO journal_api;
ANALYZE place_names;
ANALYZE place_sources;
ANALYZE place_tokens;
COMMIT;
