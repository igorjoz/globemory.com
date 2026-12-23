\set ON_ERROR_STOP on
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL max_parallel_workers_per_gather=0;
SET LOCAL work_mem='64MB';
SELECT 'places',count(*) FROM places;
SELECT 'orphan_stops',count(*) FROM trip_stops t WHERE place_id IS NOT NULL AND NOT EXISTS (SELECT FROM places p WHERE p.id=t.place_id);
SELECT 'ownership',p.country_code,count(*) FROM america_ownership.original o JOIN places p USING(id)
 JOIN place_sources s ON s.place_id=p.id AND s.source=o.source WHERE p.country_code=o.target GROUP BY 2;
SELECT 'supplements',p.country_code,count(*) FROM american_supplements.touched t JOIN places p USING(id,country_code) GROUP BY 2;
SELECT 'names',count(*) FROM ((TABLE public.place_names EXCEPT ALL TABLE catalog_c3.place_names)
 UNION ALL (TABLE catalog_c3.place_names EXCEPT ALL TABLE public.place_names)) delta;
SELECT 'sources',count(*) FROM ((TABLE public.place_sources EXCEPT ALL TABLE catalog_c3.place_sources)
 UNION ALL (TABLE catalog_c3.place_sources EXCEPT ALL TABLE public.place_sources)) delta;
SELECT 'tokens',count(*) FROM (
 (SELECT token COLLATE "C",place_id FROM public.place_tokens EXCEPT ALL SELECT token,unnest(ids) FROM catalog_c3.place_tokens)
 UNION ALL (SELECT token,unnest(ids) FROM catalog_c3.place_tokens EXCEPT ALL SELECT token COLLATE "C",place_id FROM public.place_tokens)
) delta;
COMMIT;
