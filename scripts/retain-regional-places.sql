-- Existing GeoNames records outside the GB dump or absent from the US selection.
BEGIN;
SET LOCAL search_path=regional_catalog,public;
CREATE TEMP TABLE retained ON COMMIT DROP AS
SELECT p.id FROM public.places p JOIN regional_release r ON r.code=p.country_code
WHERE ((r.code='GBR' AND p.id IN (2411585,2411619,13527003,13527004,13527005,13527006,13527007))
    OR (r.code='USA' AND p.id IN (4556483,5561194,4849708,4714259,5039796,5053593)))
AND NOT EXISTS (SELECT FROM regional_catalog.places n WHERE n.id=p.id);
INSERT INTO regional_catalog.places SELECT p.* FROM public.places p JOIN retained USING(id);
INSERT INTO regional_catalog.place_names SELECT n.* FROM public.place_names n JOIN retained r ON n.place_id=r.id;
INSERT INTO regional_catalog.place_sources SELECT s.* FROM public.place_sources s JOIN retained r ON s.place_id=r.id;
INSERT INTO regional_catalog.place_tokens SELECT t.* FROM public.place_tokens t JOIN retained r ON t.place_id=r.id;
INSERT INTO regional_catalog.place_words SELECT DISTINCT token FROM regional_catalog.place_tokens t JOIN retained r ON t.place_id=r.id WHERE length(token)>=4 ON CONFLICT DO NOTHING;
SET LOCAL max_parallel_workers_per_gather=0;
-- Preserve the existing Polish IDs for ten reviewed duplicate_ids in coastal extracts.
CREATE TEMP TABLE duplicate_ids ON COMMIT DROP AS
SELECT DISTINCT r.place_id FROM regional_catalog.place_sources r
JOIN public.place_sources s USING(source)
JOIN public.places p ON p.id=s.place_id
JOIN regional_catalog.places n ON n.id=r.place_id
WHERE p.country_code='POL' AND n.country_code='DEU' AND n.name=p.name
AND r.place_id<0 AND r.source IN ('osm:n:1372782661','osm:n:1057598090','osm:r:9911139',
'osm:n:12946795901','osm:n:331930428','osm:n:10005809217','osm:w:423723942',
'osm:w:96874854','osm:n:3842202409','osm:n:3494708254');
DELETE FROM regional_catalog.place_sources WHERE place_id IN (SELECT place_id FROM duplicate_ids);
DELETE FROM regional_catalog.place_tokens WHERE place_id IN (SELECT place_id FROM duplicate_ids);
DELETE FROM regional_catalog.places WHERE id IN (SELECT place_id FROM duplicate_ids);
DELETE FROM regional_catalog.place_words w WHERE EXISTS(SELECT FROM duplicate_ids)
AND NOT EXISTS(SELECT FROM regional_catalog.place_tokens t WHERE t.token=w.word);
COMMIT;
