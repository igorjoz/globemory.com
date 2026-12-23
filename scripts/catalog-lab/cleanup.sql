-- Run on the development copy after saving measurements. Only lab objects are eligible.
\set ON_ERROR_STOP on
BEGIN;
\if :{?plus}
SET LOCAL lab.mode='plus';
\else
SET LOCAL lab.mode='original';
\endif
SET LOCAL lock_timeout='3s';
DO $$
DECLARE ns text;
targets text[] := CASE WHEN current_setting('lab.mode')='plus' THEN
  ARRAY['lab_plus','lab_direct','lab_fast','lab_ve_plus','lab_ve_direct','lab_ve_fast','lab_ve','lab_sk']
  ELSE ARRAY['lab_ref','lab_a','lab_b','lab_c','lab_d','lab_ve_ref','lab_ve_a','lab_ve_b','lab_ve_c','lab_ve_d','lab_ve','lab_sk'] END;
BEGIN
  IF current_database()<>'globemory_dev' THEN RAISE EXCEPTION 'Development database required'; END IF;
  FOREACH ns IN ARRAY targets LOOP
    IF to_regclass(format('%I.places',ns)) IS NULL THEN RAISE EXCEPTION 'Missing lab schema %',ns; END IF;
    IF EXISTS (SELECT FROM pg_class WHERE relnamespace=ns::regnamespace AND relkind IN ('r','v','m','p','f') AND relname NOT IN
      ('places','place_names','place_sources','place_words','place_tokens','regional_release','compact_places','contexts','exceptions','osm_sources','sparse_names')) THEN
      RAISE EXCEPTION 'Unrecognized tables in %',ns;
    END IF;
    -- RESTRICT instead of CASCADE protects objects outside the experiment.
    IF ns IN ('lab_d','lab_ve_d') THEN
      EXECUTE format('DROP VIEW %1$I.places,%1$I.place_names,%1$I.place_sources',ns);
      EXECUTE format('DROP TABLE %1$I.compact_places,%1$I.contexts,%1$I.exceptions,%1$I.osm_sources,%1$I.sparse_names',ns);
    ELSIF ns IN ('lab_plus','lab_direct','lab_fast','lab_ve_plus','lab_ve_direct','lab_ve_fast') THEN
      EXECUTE format('DROP VIEW %1$I.place_names,%1$I.place_sources',ns);
      EXECUTE format('DROP TABLE %1$I.exceptions,%1$I.osm_sources,%1$I.sparse_names',ns);
    ELSE
      EXECUTE format('DROP TABLE %1$I.place_sources,%1$I.place_names',ns);
    END IF;
    EXECUTE format('DROP TABLE %1$I.place_words,%1$I.place_tokens',ns);
    IF ns NOT IN ('lab_d','lab_ve_d') THEN EXECUTE format('DROP TABLE %I.places',ns); END IF;
    IF ns='lab_sk' THEN EXECUTE 'DROP TABLE lab_sk.regional_release'; END IF;
    EXECUTE format('DROP SCHEMA %I',ns);
  END LOOP;
END $$;
COMMIT;
