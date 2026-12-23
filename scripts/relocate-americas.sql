-- Feed the reviewed TSV through COPY FROM STDIN on the catalog owner connection.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL lock_timeout='5s';
LOCK public.places, public.place_sources IN SHARE ROW EXCLUSIVE MODE;
CREATE SCHEMA america_ownership;
CREATE TEMP TABLE transfer(id int PRIMARY KEY, previous text, target text, source text) ON COMMIT DROP;
COPY transfer FROM STDIN;
-- INSERT_MOVES
CREATE TABLE america_ownership.original AS
 SELECT p.*,t.target,t.source FROM public.places p JOIN transfer t USING(id)
 JOIN public.place_sources s ON s.place_id=p.id AND s.source=t.source
 JOIN public.countries c ON c.code=t.target
 WHERE p.id<0 AND p.country_code=t.previous AND t.previous='USA' AND t.target IN ('CAN','MEX');
ALTER TABLE america_ownership.original ADD PRIMARY KEY(id);
DO $$
BEGIN
 IF (SELECT count(*) FROM america_ownership.original)<>610 OR (SELECT count(*) FROM transfer)<>610
 OR EXISTS(SELECT FROM transfer WHERE to_regnamespace('previous_'||lower(target)) IS NULL)
 THEN RAISE EXCEPTION 'Ownership preconditions failed'; END IF;
END $$;
-- Use a nearby settlement on the correct side for the displayed context.
WITH fixes AS MATERIALIZED (
 SELECT o.id,o.target,c.name AS country,town.name,town.region,town.context
 FROM america_ownership.original o JOIN public.countries c ON c.code=o.target
 LEFT JOIN LATERAL (
   SELECT t.name,t.region,t.context FROM public.places t
   WHERE t.kind='settlement' AND t.country_code=o.target AND
     point(t.longitude,t.latitude) <@ box(point(o.longitude-.1,o.latitude-.1),point(o.longitude+.1,o.latitude+.1))
   ORDER BY (t.latitude-o.latitude)^2 + ((t.longitude-o.longitude)*cos(radians(o.latitude)))^2,t.id LIMIT 1
 ) town ON true
)
UPDATE public.places p SET country_code=f.target,city=coalesce(f.name,''),region=coalesce(f.region,''),
 context=lower(concat_ws(' ',f.name,f.context,f.country,f.target))
 FROM fixes f WHERE p.id=f.id;
COMMIT;
