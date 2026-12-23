-- After staging the four verified files as supp_am_<iso>, run once as owner.
-- Pass -v rollback=1 to restore the previous rows before any subsequent refresh.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL max_parallel_workers_per_gather=0;
SET LOCAL search_path=public,pg_catalog;
LOCK places, place_names, place_sources, place_tokens, place_words IN SHARE ROW EXCLUSIVE MODE;
SELECT (SELECT relkind='v' FROM pg_class WHERE oid='public.place_tokens'::regclass) AS c3_only \gset
\if :c3_only
SET LOCAL enable_nestloop=off;
\endif
\if :{?rollback}
ALTER SCHEMA american_supplements RENAME TO undone_supplements;
CREATE TEMP TABLE touched ON COMMIT DROP AS TABLE undone_supplements.touched;
CREATE TEMP TABLE old_words ON COMMIT DROP AS
 SELECT DISTINCT token AS word FROM place_tokens JOIN touched ON place_id=id WHERE length(token)>=4;
CREATE TEMP TABLE incoming AS TABLE undone_supplements.places;
CREATE TEMP TABLE names AS TABLE undone_supplements.place_names;
CREATE TEMP TABLE sources AS TABLE undone_supplements.place_sources;
CREATE TEMP TABLE tokens AS TABLE undone_supplements.place_tokens;
DO $$
BEGIN
 IF EXISTS (SELECT FROM touched t LEFT JOIN places p USING(id) WHERE p.country_code IS DISTINCT FROM t.country_code)
 THEN RAISE EXCEPTION 'Ownership changed'; END IF;
END $$;
\else
CREATE TEMP TABLE incoming AS
 SELECT * FROM supp_am_bq.places UNION ALL SELECT * FROM supp_am_gf.places
 UNION ALL SELECT * FROM supp_am_gp.places UNION ALL SELECT * FROM supp_am_mq.places;
CREATE TEMP TABLE touched ON COMMIT DROP AS SELECT id,country_code FROM incoming;
ALTER TABLE touched ADD PRIMARY KEY(id);
ANALYZE touched;
CREATE SCHEMA american_supplements;
CREATE TABLE american_supplements.touched AS TABLE touched;
CREATE TABLE american_supplements.places AS SELECT p.* FROM places p JOIN touched USING(id);
CREATE TABLE american_supplements.place_names AS SELECT n.* FROM place_names n JOIN touched ON n.place_id=id;
CREATE TABLE american_supplements.place_sources AS SELECT n.* FROM place_sources n JOIN touched ON n.place_id=id;
CREATE TABLE american_supplements.place_tokens AS SELECT n.* FROM place_tokens n JOIN touched ON n.place_id=id;
CREATE TEMP TABLE sources AS
 SELECT * FROM supp_am_bq.place_sources UNION SELECT * FROM supp_am_gf.place_sources
 UNION SELECT * FROM supp_am_gp.place_sources UNION SELECT * FROM supp_am_mq.place_sources
 UNION SELECT * FROM american_supplements.place_sources;
CREATE TEMP TABLE tokens AS
 SELECT * FROM supp_am_bq.place_tokens UNION SELECT * FROM supp_am_gf.place_tokens
 UNION SELECT * FROM supp_am_gp.place_tokens UNION SELECT * FROM supp_am_mq.place_tokens
 UNION SELECT * FROM american_supplements.place_tokens;
CREATE TEMP TABLE names AS
 WITH combined AS (
 SELECT * FROM supp_am_bq.place_names UNION ALL SELECT * FROM supp_am_gf.place_names
 UNION ALL SELECT * FROM supp_am_gp.place_names UNION ALL SELECT * FROM supp_am_mq.place_names
 UNION ALL SELECT * FROM american_supplements.place_names)
 SELECT term,place_id,coalesce(jsonb_agg(DISTINCT value ORDER BY value) FILTER(WHERE value IS NOT NULL),'[]')::text aliases
 FROM combined LEFT JOIN LATERAL jsonb_array_elements(aliases::jsonb) ON true GROUP BY term,place_id;
DO $$
BEGIN
 IF (SELECT count(*) FROM touched WHERE country_code='FRA')<>6200
 OR (SELECT count(*) FROM touched WHERE country_code='NLD')<>315
 OR (SELECT count(*) FROM touched)<>6515
 OR (SELECT count(*) FROM american_supplements.places)<>81
 OR EXISTS(SELECT FROM american_supplements.places p JOIN incoming i USING(id)
   WHERE p.id<0 OR p.name<>i.name OR p.country_code<>i.country_code)
 OR EXISTS(SELECT FROM sources s JOIN place_sources p USING(source) WHERE s.place_id<>p.place_id)
 OR EXISTS(SELECT FROM sources WHERE source !~ '^osm:[nwr]:[0-9]+$' AND source<>'gn:'||place_id)
 THEN RAISE EXCEPTION 'Supplement mismatch'; END IF;
END $$;
-- Preserve the published metadata of settlements already in the parent catalog.
DELETE FROM incoming USING american_supplements.places p WHERE incoming.id=p.id;
INSERT INTO incoming TABLE american_supplements.places;
\endif
ANALYZE touched;
CREATE TEMP TABLE changed_tokens ON COMMIT DROP AS
 SELECT token COLLATE "C" token FROM place_tokens JOIN touched ON place_id=id
 UNION SELECT token COLLATE "C" FROM tokens;
ANALYZE changed_tokens;
\if :c3_only
CREATE TEMP VIEW removed AS SELECT id FROM touched;
CALL c3_writer.apply_batch();
DROP VIEW removed;
\else
DELETE FROM place_tokens USING touched WHERE place_id=id;
DELETE FROM place_sources USING touched WHERE place_id=id;
DELETE FROM place_names USING touched WHERE place_id=id;
DELETE FROM places USING touched WHERE places.id=touched.id;
INSERT INTO places TABLE incoming;
INSERT INTO place_names TABLE names;
INSERT INTO place_sources TABLE sources;
INSERT INTO place_tokens TABLE tokens;
INSERT INTO place_words SELECT DISTINCT token FROM tokens WHERE length(token)>=4 ON CONFLICT DO NOTHING;
\if :{?rollback}
DELETE FROM place_words w USING old_words o WHERE w.word=o.word
 AND NOT EXISTS (SELECT FROM place_tokens WHERE token=w.word);
\endif
DELETE FROM catalog_c3.sparse_names USING touched WHERE place_id=id;
DELETE FROM catalog_c3.osm_sources USING touched WHERE place_id=id;
INSERT INTO catalog_c3.sparse_names SELECT term,place_id,nullif(aliases,'[]') FROM names;
INSERT INTO catalog_c3.osm_sources SELECT split_part(source,':',3)::bigint,place_id,split_part(source,':',2)::char(1)
 FROM sources WHERE source ~ '^osm:[nwr]:[0-9]+$';
DELETE FROM catalog_c3.place_tokens t USING changed_tokens c WHERE t.token=c.token;
INSERT INTO catalog_c3.place_tokens
 SELECT token,block,array_agg(place_id ORDER BY place_id) FROM (
 SELECT c.token,t.place_id,((row_number() OVER (PARTITION BY c.token ORDER BY t.place_id)-1)/1024)::int block
 FROM place_tokens t JOIN changed_tokens c ON t.token COLLATE "C"=c.token
 ) a GROUP BY token,block;
\endif
COMMIT;
