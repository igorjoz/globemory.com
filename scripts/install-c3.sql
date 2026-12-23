\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL max_parallel_workers_per_gather=0;
SET LOCAL maintenance_work_mem='128MB';
SET LOCAL work_mem='48MB';
CREATE SCHEMA catalog_c3;
SET LOCAL search_path=catalog_c3,public;
LOCK public.places, public.place_sources, public.place_names, public.place_tokens, public.place_words IN SHARE MODE;
DO $$
BEGIN
 IF current_setting('pg_trgm.similarity_threshold',true)::float > 0.35 THEN RAISE EXCEPTION 'Invalid threshold'; END IF;
END $$;
CREATE INDEX c3_shortlist ON public.place_words USING gin ((word || '') gin_trgm_ops);
ANALYZE public.place_words;
CREATE TABLE osm_sources AS SELECT split_part(source,':',3)::bigint osm_id,place_id,split_part(source,':',2)::char(1) type
 FROM public.place_sources WHERE source ~ '^osm:[nwr]:[0-9]+$';
ALTER TABLE osm_sources ADD PRIMARY KEY(osm_id,type);
CREATE TABLE exceptions AS SELECT * FROM public.place_sources WHERE source !~ '^osm:[nwr]:[0-9]+$' AND source<>'gn:'||place_id;
ALTER TABLE exceptions ADD PRIMARY KEY(source);
CREATE VIEW place_sources AS SELECT 'gn:'||id source,id place_id FROM places WHERE id>0
 UNION ALL SELECT 'osm:'||type||':'||osm_id,place_id FROM osm_sources UNION ALL SELECT * FROM exceptions;
CREATE TABLE sparse_names AS SELECT term,place_id,nullif(aliases,'[]') aliases FROM public.place_names ORDER BY place_id,term;
ALTER TABLE sparse_names ADD PRIMARY KEY(term,place_id);
CREATE INDEX sparse_id ON sparse_names(place_id);
CREATE VIEW place_names AS SELECT term,place_id,coalesce(aliases,'[]') aliases FROM sparse_names;
ANALYZE sparse_names; ANALYZE osm_sources; ANALYZE exceptions;
CREATE TABLE place_tokens AS SELECT token,block,array_agg(place_id ORDER BY place_id) ids FROM
(SELECT token COLLATE "C" token,place_id,((row_number() over(partition by token COLLATE "C" order by place_id)-1)/1024)::int block FROM public.place_tokens) x GROUP BY token,block;
ALTER TABLE place_tokens ADD PRIMARY KEY(token,block);
ANALYZE place_tokens;
DO $$
BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='journal_api') THEN
   GRANT USAGE ON SCHEMA catalog_c3 TO journal_api;
   GRANT SELECT ON catalog_c3.place_names,catalog_c3.place_tokens TO journal_api;
 END IF;
END $$;
COMMIT;
