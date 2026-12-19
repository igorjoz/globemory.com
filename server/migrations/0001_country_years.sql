ALTER TABLE "visited_countries" ADD COLUMN "years" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "visited_countries" ADD COLUMN "version" uuid DEFAULT gen_random_uuid() NOT NULL;
--> statement-breakpoint
UPDATE "visited_countries" SET "years" = ARRAY["year"] WHERE "year" IS NOT NULL;
