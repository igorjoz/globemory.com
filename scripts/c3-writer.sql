-- Install in the same transaction as the C+3 compatibility views.
CREATE SCHEMA c3_writer;
REVOKE ALL ON SCHEMA c3_writer FROM PUBLIC;
CREATE PROCEDURE c3_writer.apply_batch()
LANGUAGE plpgsql SET search_path=pg_catalog,public,pg_temp AS $body$
BEGIN
 IF (SELECT relkind FROM pg_class WHERE oid='public.place_tokens'::regclass)<>'v'
 THEN RAISE EXCEPTION 'Compact writes require compatibility views'; END IF;
 LOCK public.trip_stops IN SHARE MODE;
 IF EXISTS (SELECT FROM trip_stops s JOIN removed r ON s.place_id=r.id
   WHERE NOT EXISTS (SELECT FROM incoming i WHERE i.id=r.id))
 THEN RAISE EXCEPTION 'Would orphan a trip stop'; END IF;
 IF EXISTS (SELECT FROM incoming i WHERE i.id>0 AND NOT EXISTS
    (SELECT FROM sources s WHERE s.place_id=i.id AND s.source='gn:'||i.id))
 OR EXISTS (SELECT FROM sources WHERE source !~ '^(osm:[nwr]:[1-9][0-9]*|gn:[1-9][0-9]*)$')
 OR EXISTS (SELECT FROM sources GROUP BY source HAVING count(*)>1)
 OR EXISTS (SELECT FROM sources s JOIN place_sources p USING(source) WHERE s.place_id<>p.place_id)
 OR EXISTS (SELECT FROM sources s WHERE s.source LIKE 'gn:%' AND s.source<>'gn:'||s.place_id
    AND EXISTS (SELECT FROM incoming i WHERE 'gn:'||i.id=s.source))
 OR EXISTS (SELECT FROM (SELECT place_id FROM sources UNION ALL SELECT place_id FROM names
   UNION ALL SELECT place_id FROM tokens) d WHERE NOT EXISTS (SELECT FROM incoming i WHERE i.id=d.place_id))
 THEN RAISE EXCEPTION 'Invalid mappings'; END IF;

-- Keep old links for other regions, including links in subsequent blocks.
CREATE TEMP TABLE merged ON COMMIT DROP AS
 SELECT b.token,u.place_id
 FROM catalog_c3.place_tokens b JOIN changed_tokens c USING(token)
 CROSS JOIN LATERAL unnest(b.ids) AS u(place_id)
 WHERE NOT EXISTS (SELECT FROM removed r WHERE r.id=u.place_id)
 UNION ALL SELECT token COLLATE "C",place_id FROM tokens;
ALTER TABLE merged ADD PRIMARY KEY(token,place_id);
DELETE FROM catalog_c3.sparse_names USING removed WHERE place_id=id;
DELETE FROM catalog_c3.osm_sources USING removed WHERE place_id=id;
DELETE FROM catalog_c3.exceptions USING removed WHERE place_id=id;
DELETE FROM places USING removed WHERE places.id=removed.id;
INSERT INTO places TABLE incoming;
INSERT INTO catalog_c3.sparse_names SELECT term,place_id,nullif(aliases,'[]') FROM names;
INSERT INTO catalog_c3.osm_sources SELECT split_part(source,':',3)::bigint,place_id,split_part(source,':',2)::char(1)
 FROM sources WHERE source LIKE 'osm:%';
INSERT INTO catalog_c3.exceptions SELECT * FROM sources WHERE source LIKE 'gn:%' AND source<>'gn:'||place_id;
DELETE FROM catalog_c3.place_tokens b USING changed_tokens c WHERE b.token=c.token;
INSERT INTO catalog_c3.place_tokens
 SELECT token,block,array_agg(place_id ORDER BY place_id) FROM (
 SELECT token,place_id,((row_number() OVER (PARTITION BY token ORDER BY place_id)-1)/1024)::int block
 FROM merged) x GROUP BY token,block;
INSERT INTO place_words SELECT DISTINCT token FROM tokens WHERE length(token)>=4 ON CONFLICT DO NOTHING;
DELETE FROM place_words w USING changed_tokens c WHERE w.word COLLATE "C"=c.token
 AND NOT EXISTS (SELECT FROM merged m WHERE m.token=c.token);
END
$body$;

-- Swap intact physical schemas, retaining the old compact indexes for reversal.
CREATE PROCEDURE c3_writer.global_release(undo boolean)
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $body$
DECLARE target text := CASE WHEN undo THEN 'previous_catalog' ELSE 'incoming_catalog' END;
        outgoing text := CASE WHEN undo THEN 'undone_catalog' ELSE 'previous_catalog' END;
        old_compact text := CASE WHEN undo THEN 'undone_c3' ELSE 'previous_c3' END;
        new_compact text := CASE WHEN undo THEN 'previous_c3' ELSE 'incoming_c3' END;
        bad boolean;
        gist_name text;
BEGIN
 IF (SELECT relkind FROM pg_class WHERE oid='public.place_tokens'::regclass)<>'v'
 THEN RAISE EXCEPTION 'Compact writes require compatibility views'; END IF;
 LOCK public.places,public.place_words,public.place_names,public.place_sources,
   public.place_tokens IN SHARE ROW EXCLUSIVE MODE;
 EXECUTE format('LOCK %I.places, %I.place_words IN SHARE MODE',target,target);
 IF NOT undo THEN
   LOCK incoming_catalog.place_tokens,incoming_catalog.place_sources,incoming_catalog.place_names IN SHARE MODE;
   IF (SELECT count(*) FROM incoming_catalog.global_release)<>1
      OR NOT EXISTS (SELECT FROM incoming_catalog.places WHERE id=3647119)
      OR NOT EXISTS (SELECT FROM incoming_catalog.places WHERE name='Milan' AND country_code='ITA')
      OR (SELECT count(DISTINCT country_code) FROM incoming_catalog.places)<200
      OR (SELECT count(*) FROM incoming_catalog.place_sources WHERE source LIKE 'osm:%')<100000
      OR EXISTS(SELECT country_code FROM public.places EXCEPT SELECT country_code FROM incoming_catalog.places)
      OR EXISTS(SELECT FROM incoming_catalog.place_sources WHERE source !~ '^(osm:[nwr]:[1-9][0-9]*|gn:[1-9][0-9]*)$')
      OR EXISTS(SELECT 'gn:'||id,id FROM incoming_catalog.places WHERE id>0
                EXCEPT SELECT source,place_id FROM incoming_catalog.place_sources)
      OR EXISTS(SELECT source,place_id FROM public.place_sources
                EXCEPT SELECT source,place_id FROM incoming_catalog.place_sources)
   THEN RAISE EXCEPTION 'Incomplete global catalog or changed identifiers'; END IF;
   CREATE SCHEMA incoming_c3;
   CREATE TABLE incoming_c3.sparse_names (LIKE catalog_c3.sparse_names INCLUDING ALL);
   CREATE TABLE incoming_c3.place_tokens (LIKE catalog_c3.place_tokens INCLUDING ALL);
   CREATE TABLE incoming_c3.osm_sources (LIKE catalog_c3.osm_sources INCLUDING ALL);
   CREATE TABLE incoming_c3.exceptions (LIKE catalog_c3.exceptions INCLUDING ALL);
   INSERT INTO incoming_c3.sparse_names SELECT term,place_id,nullif(aliases,'[]') FROM incoming_catalog.place_names;
   INSERT INTO incoming_c3.osm_sources SELECT split_part(source,':',3)::bigint,place_id,split_part(source,':',2)::char(1)
      FROM incoming_catalog.place_sources WHERE source LIKE 'osm:%';
   INSERT INTO incoming_c3.exceptions SELECT * FROM incoming_catalog.place_sources
     WHERE source LIKE 'gn:%' AND source<>'gn:'||place_id;
   INSERT INTO incoming_c3.place_tokens
     SELECT token,block,array_agg(place_id ORDER BY place_id) FROM (
       SELECT token COLLATE "C" token,place_id,
         ((row_number() OVER (PARTITION BY token COLLATE "C" ORDER BY place_id)-1)/1024)::int block
       FROM incoming_catalog.place_tokens) t GROUP BY token,block;
   CREATE VIEW incoming_c3.place_names AS
     SELECT term,place_id,coalesce(aliases,'[]') aliases FROM incoming_c3.sparse_names;
   CREATE VIEW incoming_c3.place_sources AS
     SELECT 'gn:'||id source,id place_id FROM incoming_catalog.places WHERE id>0
     UNION ALL SELECT 'osm:'||type||':'||osm_id,place_id FROM incoming_c3.osm_sources
     UNION ALL TABLE incoming_c3.exceptions;
   ANALYZE incoming_c3.place_tokens;
   ANALYZE incoming_c3.sparse_names;
   ANALYZE incoming_c3.exceptions;
   ANALYZE incoming_c3.osm_sources;
   SELECT c.relname INTO STRICT gist_name FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid
     JOIN pg_am a ON c.relam=a.oid WHERE i.indrelid='incoming_catalog.place_words'::regclass AND a.amname='gist';
   IF gist_name<>'word_similarity' THEN
     EXECUTE format('ALTER INDEX incoming_catalog.%I RENAME TO word_similarity',gist_name);
   END IF;
   DROP TABLE incoming_catalog.place_sources,incoming_catalog.place_tokens,incoming_catalog.place_names;
 END IF;
 LOCK public.trip_stops IN SHARE MODE;
 EXECUTE format('SELECT EXISTS(SELECT FROM public.trip_stops s WHERE s.place_id IS NOT NULL AND
   NOT EXISTS (SELECT FROM %I.places p WHERE p.id=s.place_id))',target) INTO bad;
 IF bad THEN RAISE EXCEPTION 'Would orphan a trip stop'; END IF;
 EXECUTE format('CREATE SCHEMA %I',outgoing);
 EXECUTE format('ALTER TABLE public.places SET SCHEMA %I',outgoing);
 EXECUTE format('ALTER TABLE public.place_words SET SCHEMA %I',outgoing);
 EXECUTE format('ALTER TABLE %I.places SET SCHEMA public',target);
 EXECUTE format('ALTER TABLE %I.place_words SET SCHEMA public',target);
 EXECUTE format('ALTER TABLE %I.global_release SET SCHEMA %I',target,outgoing);
 EXECUTE format('ALTER SCHEMA catalog_c3 RENAME TO %I',old_compact);
 EXECUTE format('ALTER SCHEMA %I RENAME TO catalog_c3',new_compact);
 EXECUTE format('DROP SCHEMA %I',target);
 CREATE OR REPLACE VIEW public.place_names AS TABLE catalog_c3.place_names;
 CREATE OR REPLACE VIEW public.place_sources AS TABLE catalog_c3.place_sources;
 CREATE OR REPLACE VIEW public.place_tokens AS
   SELECT token COLLATE "default" token,unnest(ids) place_id FROM catalog_c3.place_tokens;
 GRANT USAGE ON SCHEMA catalog_c3 TO journal_api;
 GRANT SELECT ON public.places,public.place_words,catalog_c3.place_tokens,catalog_c3.place_names TO journal_api;
END
$body$;
