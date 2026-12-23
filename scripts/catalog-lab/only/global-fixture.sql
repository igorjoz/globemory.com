-- Extend the sample solely to exercise the real global publisher's coverage checks.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'c3_rehearsal' THEN RAISE EXCEPTION 'Lab only'; END IF;
END $$;
CREATE SCHEMA incoming_catalog;
SET LOCAL search_path=incoming_catalog,public;
CREATE TABLE places (LIKE public.places INCLUDING ALL);
CREATE TABLE place_words (LIKE public.place_words INCLUDING ALL);
CREATE TABLE place_tokens (LIKE templates.place_tokens INCLUDING ALL);
CREATE TABLE place_sources (LIKE templates.place_sources INCLUDING ALL);
CREATE TABLE place_names (LIKE templates.place_names INCLUDING ALL);
CREATE TABLE global_release (built_at timestamptz DEFAULT now());
INSERT INTO global_release DEFAULT VALUES;
INSERT INTO places TABLE public.places;
INSERT INTO place_names TABLE public.place_names;
INSERT INTO place_tokens TABLE public.place_tokens;
INSERT INTO place_sources TABLE public.place_sources;
INSERT INTO place_words TABLE public.place_words;
INSERT INTO countries VALUES ('ITA'),('VEN') ON CONFLICT DO NOTHING;
INSERT INTO countries SELECT 'Z'||chr(65+i/26)||chr(65+i%26) FROM generate_series(0,199)i ON CONFLICT DO NOTHING;
INSERT INTO places(id,name,region,country_code,longitude,latitude,population)
 VALUES (3647119,'Canaima','','VEN',-62,5.5,0),(3173435,'Milan','','ITA',9,45,1);
INSERT INTO places(id,name,region,country_code,longitude,latitude,population)
 SELECT -2100000000+i,'Test'||i,'','Z'||chr(65+(i%200)/26)||chr(65+i%200%26),0,0,0
 FROM generate_series(1,100001)i;
INSERT INTO place_names SELECT lower(name),id,'[]' FROM places WHERE id IN (3647119,3173435) OR id BETWEEN -2099999999 AND -2099899999;
INSERT INTO place_tokens SELECT term,place_id FROM place_names WHERE place_id IN (3647119,3173435) OR place_id BETWEEN -2099999999 AND -2099899999;
INSERT INTO place_words SELECT token FROM place_tokens WHERE place_id IN (3647119,3173435) OR place_id BETWEEN -2099999999 AND -2099899999 ON CONFLICT DO NOTHING;
INSERT INTO place_sources SELECT 'osm:n:'||(9000000000000::bigint+i),-2100000000+i FROM generate_series(1,100001)i;
INSERT INTO place_sources VALUES ('gn:3647119',3647119),('gn:3173435',3173435);
ALTER TABLE places ADD FOREIGN KEY(country_code) REFERENCES public.countries(code);
ALTER TABLE place_names ADD FOREIGN KEY(place_id) REFERENCES places(id) ON DELETE CASCADE;
ALTER TABLE place_sources ADD FOREIGN KEY(place_id) REFERENCES places(id);
ALTER TABLE place_tokens ADD FOREIGN KEY(place_id) REFERENCES places(id);
COMMIT;
