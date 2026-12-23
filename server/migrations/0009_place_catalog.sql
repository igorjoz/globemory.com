CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "place_sources" (
	"source" text PRIMARY KEY NOT NULL,
	"place_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "place_tokens" (
	"token" text NOT NULL,
	"place_id" integer NOT NULL,
	CONSTRAINT "place_tokens_token_place_id_pk" PRIMARY KEY("token","place_id")
);
--> statement-breakpoint
CREATE TABLE "place_words" (
	"word" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE INDEX "token_prefix" ON "place_tokens" USING btree ("token" text_pattern_ops);--> statement-breakpoint
CREATE INDEX "word_similarity" ON "place_words" USING gist ("word" gist_trgm_ops);
--> statement-breakpoint
INSERT INTO place_sources SELECT 'gn:' || id, id FROM places;
--> statement-breakpoint
INSERT INTO place_tokens SELECT DISTINCT token,place_id FROM place_names
CROSS JOIN LATERAL regexp_split_to_table(term, '[^[:alnum:]]+') token WHERE length(token)>=2;
--> statement-breakpoint
INSERT INTO place_words SELECT DISTINCT token FROM place_tokens WHERE length(token)>=4;
--> statement-breakpoint
-- Acquire exclusive locks only after building the search indexes.
ALTER TABLE "place_names" ADD COLUMN "aliases" text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "kind" text DEFAULT 'settlement' NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "city" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "context" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "trip_stops" ADD COLUMN "place_id" integer;--> statement-breakpoint
UPDATE trip_stops SET place_id = geoname_id WHERE geoname_id IS NOT NULL;
