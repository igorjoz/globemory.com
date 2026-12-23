-- Measure lossless reconstruction of the fallback tables, without touching live data.
\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL work_mem='48MB';
SET LOCAL max_parallel_workers_per_gather=0;
SET LOCAL temp_file_limit='512MB';
DO $$ BEGIN
 IF current_database()<>'globemory_dev' THEN RAISE EXCEPTION 'Development only'; END IF;
END $$;
SELECT 'places',count(*) FROM public.places;
SELECT 'duplicate_bytes',sum(pg_total_relation_size(relid)) FROM pg_stat_user_tables
 WHERE schemaname='public' AND relname IN ('place_names','place_sources','place_tokens');
SELECT 'compact_with_shared_bytes',sum(pg_total_relation_size(relid)) FROM pg_stat_user_tables
 WHERE schemaname='catalog_c3' OR (schemaname='public' AND relname IN ('places','place_words'));
SELECT 'names_delta',count(*) FROM ((TABLE public.place_names EXCEPT ALL TABLE catalog_c3.place_names)
 UNION ALL (TABLE catalog_c3.place_names EXCEPT ALL TABLE public.place_names)) delta;
SELECT 'sources_delta',count(*) FROM ((TABLE public.place_sources EXCEPT ALL TABLE catalog_c3.place_sources)
 UNION ALL (TABLE catalog_c3.place_sources EXCEPT ALL TABLE public.place_sources)) delta;
SELECT 'tokens_delta',count(*) FROM (
 (SELECT token COLLATE "C",place_id FROM public.place_tokens EXCEPT ALL SELECT token,unnest(ids) FROM catalog_c3.place_tokens)
 UNION ALL (SELECT token,unnest(ids) FROM catalog_c3.place_tokens EXCEPT ALL SELECT token COLLATE "C",place_id FROM public.place_tokens)
) delta;
ROLLBACK;
