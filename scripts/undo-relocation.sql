\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$
DECLARE n int;
BEGIN
 UPDATE public.places p SET country_code=o.country_code,city=o.city,region=o.region,context=o.context
 FROM europe_ownership.original o WHERE p.id=o.id AND p.country_code=o.target;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>(SELECT count(*) FROM europe_ownership.original) THEN RAISE EXCEPTION 'Review changed records before undo'; END IF;
END $$;
ALTER SCHEMA europe_ownership RENAME TO europe_ownership_undone;
COMMIT;
