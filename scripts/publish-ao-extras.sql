-- Add UM, XA and XS only after loading their reviewed files as ao_um, ao_xa and ao_xs.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path=public,pg_catalog;
SET LOCAL lock_timeout='5s';
SET LOCAL max_parallel_workers_per_gather=0;
LOCK places, place_names, place_sources, place_tokens, place_words IN SHARE ROW EXCLUSIVE MODE;
SELECT (SELECT relkind='v' FROM pg_class WHERE oid='public.place_tokens'::regclass) AS c3_only \gset
\if :c3_only
SET LOCAL enable_nestloop=off;
\endif
CREATE TEMP TABLE extra ON COMMIT DROP AS
 SELECT * FROM ao_um.places UNION ALL TABLE ao_xa.places UNION ALL TABLE ao_xs.places;
CREATE TEMP TABLE src ON COMMIT DROP AS
 SELECT * FROM ao_um.place_sources UNION ALL TABLE ao_xa.place_sources UNION ALL TABLE ao_xs.place_sources;
CREATE TEMP TABLE tok ON COMMIT DROP AS
 SELECT * FROM ao_um.place_tokens UNION ALL TABLE ao_xa.place_tokens UNION ALL TABLE ao_xs.place_tokens;
CREATE TEMP TABLE names ON COMMIT DROP AS
 SELECT * FROM ao_um.place_names UNION ALL TABLE ao_xa.place_names UNION ALL TABLE ao_xs.place_names;
ALTER TABLE extra ADD PRIMARY KEY(id);
ANALYZE extra;
DO $$
BEGIN
 IF (SELECT count(*) FROM extra)<>101 OR (SELECT count(*) FROM extra WHERE country_code='USA')<>80
 OR (SELECT count(*) FROM extra WHERE country_code='ATC')<>8 OR (SELECT count(*) FROM extra WHERE country_code='KAS')<>13
 OR EXISTS(SELECT FROM src WHERE source !~ '^osm:[nwr]:[0-9]+$' AND source<>'gn:'||place_id)
 THEN RAISE EXCEPTION 'Unexpected supplements'; END IF;
END $$;
CREATE TEMP TABLE changed_tokens ON COMMIT DROP AS SELECT DISTINCT token COLLATE "C" token FROM tok;
ANALYZE changed_tokens;
\if :{?rollback}
DO $$
BEGIN
 IF EXISTS(TABLE extra EXCEPT TABLE public.places)
 OR EXISTS(TABLE src EXCEPT TABLE public.place_sources)
 OR EXISTS(SELECT FROM trip_stops JOIN extra ON extra.id=trip_stops.place_id)
 THEN RAISE EXCEPTION 'Review changed places or trip references before reversal'; END IF;
END $$;
ALTER SCHEMA ao_additions RENAME TO ao_additions_undone;
\if :c3_only
CREATE TEMP VIEW removed AS SELECT id FROM extra;
CREATE TEMP VIEW incoming AS SELECT * FROM extra WHERE false;
CREATE TEMP VIEW tokens AS SELECT * FROM tok WHERE false;
CREATE TEMP VIEW sources AS SELECT * FROM src WHERE false;
TRUNCATE names;
INSERT INTO changed_tokens SELECT DISTINCT t.token COLLATE "C" FROM place_tokens t JOIN extra ON t.place_id=id
 EXCEPT SELECT token FROM changed_tokens;
\else
DELETE FROM catalog_c3.sparse_names USING extra WHERE place_id=id;
DELETE FROM catalog_c3.osm_sources USING extra WHERE place_id=id;
DELETE FROM place_tokens USING extra WHERE place_id=id;
DELETE FROM place_sources USING extra WHERE place_id=id;
DELETE FROM place_names USING extra WHERE place_id=id;
DELETE FROM places USING extra WHERE places.id=extra.id;
DELETE FROM place_words w USING changed_tokens c WHERE w.word=c.token AND NOT EXISTS(SELECT FROM place_tokens WHERE token=w.word);
\endif
\else
CREATE SCHEMA ao_additions;
CREATE TABLE ao_additions.touched AS SELECT id,country_code FROM extra;
\if :c3_only
CREATE TEMP VIEW removed AS SELECT id FROM extra WHERE false;
CREATE TEMP VIEW incoming AS TABLE extra;
CREATE TEMP VIEW tokens AS TABLE tok;
CREATE TEMP VIEW sources AS TABLE src;
\else
INSERT INTO places TABLE extra;
INSERT INTO place_names TABLE names;
INSERT INTO place_sources TABLE src;
INSERT INTO place_tokens TABLE tok;
INSERT INTO place_words SELECT DISTINCT token FROM tok WHERE length(token)>=4 ON CONFLICT DO NOTHING;
INSERT INTO catalog_c3.sparse_names SELECT term,place_id,nullif(aliases,'[]') FROM names;
INSERT INTO catalog_c3.osm_sources SELECT split_part(source,':',3)::bigint,place_id,split_part(source,':',2)::char(1)
 FROM src WHERE source ~ '^osm:[nwr]:[0-9]+$';
\endif
\endif
\if :c3_only
CALL c3_writer.apply_batch();
DROP VIEW removed,incoming,tokens,sources;
\else
DELETE FROM catalog_c3.place_tokens t USING changed_tokens c WHERE t.token=c.token;
INSERT INTO catalog_c3.place_tokens
 SELECT token,block,array_agg(place_id ORDER BY place_id) FROM (
 SELECT c.token,t.place_id,((row_number() OVER (PARTITION BY c.token ORDER BY t.place_id)-1)/1024)::int block
 FROM public.place_tokens t JOIN changed_tokens c ON t.token COLLATE "C"=c.token
 ) a GROUP BY token,block;
\endif
COMMIT;
