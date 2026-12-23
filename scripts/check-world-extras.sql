\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL max_parallel_workers_per_gather=0;
WITH candidates AS (
 SELECT 'BV' scope,* FROM rm_bv.places UNION ALL SELECT 'SJ',* FROM rm_sj.places
 UNION ALL SELECT 'YT',* FROM rm_yt.places UNION ALL SELECT 'RE',* FROM rm_re.places
 UNION ALL SELECT 'GI',* FROM rm_gi.places)
SELECT scope,count(*),count(p.id),count(*) filter(where p.id is not null and p.country_code<>c.country_code)
FROM candidates c LEFT JOIN public.places p ON c.id=p.id GROUP BY scope ORDER BY scope;
WITH sources AS (
 SELECT * FROM rm_bv.place_sources UNION ALL TABLE rm_sj.place_sources
 UNION ALL TABLE rm_yt.place_sources UNION ALL TABLE rm_re.place_sources UNION ALL TABLE rm_gi.place_sources)
SELECT 'missing',count(*) FROM sources s LEFT JOIN public.place_sources p USING(source,place_id) WHERE p.source IS NULL;
COMMIT;
