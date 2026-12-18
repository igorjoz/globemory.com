CREATE TABLE "place_names" (
	"term" text NOT NULL,
	"place_id" integer NOT NULL,
	CONSTRAINT "place_names_term_place_id_pk" PRIMARY KEY("term","place_id")
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"region" text NOT NULL,
	"country_code" text NOT NULL,
	"longitude" double precision NOT NULL,
	"latitude" double precision NOT NULL,
	"population" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "country_plans" (
	"user_id" text NOT NULL,
	"country_code" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"completed_at" timestamp with time zone,
	"version" uuid DEFAULT gen_random_uuid() NOT NULL,
	CONSTRAINT "country_plans_user_id_country_code_pk" PRIMARY KEY("user_id","country_code")
);
--> statement-breakpoint
ALTER TABLE "trip_stops" ADD COLUMN "geoname_id" integer;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "version" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "request_key" uuid;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "request_hash" text;--> statement-breakpoint
ALTER TABLE "place_names" ADD CONSTRAINT "place_names_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "country_plans" ADD CONSTRAINT "country_plans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "country_plans" ADD CONSTRAINT "country_plans_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "public"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "place_prefix" ON "place_names" USING btree ("term" text_pattern_ops);--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_user_id_request_key_unique" UNIQUE("user_id","request_key");