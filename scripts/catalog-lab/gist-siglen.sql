-- Local experiment only. Repeat exactly the same ordering on a temp copy.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL temp_file_limit='256MB';
SET LOCAL statement_timeout='240s';
SET LOCAL maintenance_work_mem='96MB';
SET LOCAL max_parallel_workers_per_gather=0;
DO $$ BEGIN
 IF current_database()<>'globemory_dev' THEN RAISE EXCEPTION 'Development only'; END IF;
END $$;
CREATE TEMP TABLE trial AS SELECT word FROM public.place_words ORDER BY word COLLATE "C";
ANALYZE trial;
SELECT count(*) FROM trial;
CREATE TEMP TABLE observed(sig int,query text,pass int,elapsed_ms float8,terms text[]);
DO $$
DECLARE n int; test text; i int; starttime timestamptz; items text[];
BEGIN
 FOREACH n IN ARRAY ARRAY[12,64] LOOP
  EXECUTE format('CREATE INDEX trial_gist ON trial USING gist (word gist_trgm_ops(siglen=%s))',n);
  RAISE NOTICE 'sig=% bytes=%',n,pg_relation_size('pg_temp.trial_gist');
  FOR i IN 0..3 LOOP
   FOREACH test IN ARRAY ARRAY['montrealx','airees','cairoo','lagosz','warszwaa','london','yellowsotne','singpaore'] LOOP
    starttime:=clock_timestamp();
    EXECUTE 'SELECT ARRAY(SELECT word FROM trial ORDER BY word <-> $1 LIMIT 12)' INTO items USING test;
    INSERT INTO observed VALUES(n,test,i,1000*extract(epoch from clock_timestamp()-starttime),items);
   END LOOP;
  END LOOP;
  DROP INDEX pg_temp.trial_gist;
 END LOOP;
END $$;
SELECT sig,round(percentile_cont(.5) WITHIN GROUP (ORDER BY elapsed_ms)::numeric,2),round(percentile_cont(.95) WITHIN GROUP (ORDER BY elapsed_ms)::numeric,2) FROM observed WHERE pass>0 GROUP BY sig;
SELECT a.query,round(a.elapsed_ms::numeric,1),round(b.elapsed_ms::numeric,1),a.terms=b.terms, a.terms @> b.terms AND b.terms @> a.terms FROM observed a JOIN observed b USING(query,pass) WHERE a.sig=12 AND b.sig=64 AND a.pass=3 ORDER BY a.query;
ROLLBACK;
