BEGIN;
SET LOCAL lock_timeout='5s';
DO $release$
DECLARE t text;
BEGIN
  IF (SELECT relkind FROM pg_class WHERE oid='public.place_tokens'::regclass)='v' THEN
    CALL c3_writer.global_release(false);
    RETURN;
  END IF;
  IF to_regnamespace('catalog_c3') IS NOT NULL THEN
    RAISE EXCEPTION 'Global switch requires either legacy tables alone or the C+3 writer';
  END IF;
  PERFORM * FROM incoming_catalog.global_release;
  CREATE SCHEMA previous_catalog;
    IF NOT EXISTS (SELECT FROM incoming_catalog.places WHERE id=3647119)
       OR NOT EXISTS (SELECT FROM incoming_catalog.places WHERE name='Milan' AND country_code='ITA')
       OR (SELECT count(DISTINCT country_code) FROM incoming_catalog.places)<200
       OR (SELECT count(*) FROM incoming_catalog.place_sources WHERE source LIKE 'osm:%')<100000
    THEN RAISE EXCEPTION 'Catalog incomplete'; END IF;
    FOREACH t IN ARRAY ARRAY['places','place_names','place_sources','place_tokens','place_words'] LOOP
      EXECUTE format('ALTER TABLE public.%I SET SCHEMA previous_catalog',t);
      EXECUTE format('ALTER TABLE incoming_catalog.%I SET SCHEMA public',t);
      IF EXISTS (SELECT FROM pg_roles WHERE rolname='journal_api') THEN
        EXECUTE format('GRANT SELECT ON public.%I TO journal_api',t);
      END IF;
    END LOOP;
  ALTER TABLE incoming_catalog.global_release SET SCHEMA previous_catalog;
  DROP SCHEMA incoming_catalog;
END $release$;
COMMIT;
