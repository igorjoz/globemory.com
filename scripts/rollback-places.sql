BEGIN;
SET LOCAL lock_timeout='5s';
DO $release$
DECLARE t text;
BEGIN
  IF (SELECT relkind FROM pg_class WHERE oid='public.place_tokens'::regclass)='v' THEN
    CALL c3_writer.global_release(true);
    RETURN;
  END IF;
  IF to_regnamespace('catalog_c3') IS NOT NULL THEN
    RAISE EXCEPTION 'Global switch requires either legacy tables alone or the C+3 writer';
  END IF;
  CREATE SCHEMA incoming_catalog;
    FOREACH t IN ARRAY ARRAY['places','place_names','place_sources','place_tokens','place_words'] LOOP
      EXECUTE format('ALTER TABLE public.%I SET SCHEMA incoming_catalog',t);
      EXECUTE format('ALTER TABLE previous_catalog.%I SET SCHEMA public',t);
    END LOOP;
  ALTER TABLE previous_catalog.global_release SET SCHEMA incoming_catalog;
  DROP SCHEMA previous_catalog;
END $release$;
COMMIT;
