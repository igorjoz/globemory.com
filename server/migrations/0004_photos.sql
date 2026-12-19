CREATE TABLE "photo_cleanup" (
	"object_key" text PRIMARY KEY NOT NULL,
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "format" text;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "bytes" integer;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "digest" text;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "request_key" uuid;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "error" text;--> statement-breakpoint
ALTER TABLE "photos" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "cover_photo_id" uuid;--> statement-breakpoint
CREATE INDEX "photos_status_created_at_index" ON "photos" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_user_id_request_key_unique" UNIQUE("user_id","request_key");--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_stop_id_digest_unique" UNIQUE("stop_id","digest");
--> statement-breakpoint
ALTER TABLE trips ADD CONSTRAINT trip_cover_fk FOREIGN KEY (cover_photo_id)
  REFERENCES photos(id) ON DELETE SET NULL;
--> statement-breakpoint
CREATE FUNCTION validate_cover() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.cover_photo_id IS NOT NULL AND NOT EXISTS (
   SELECT 1 FROM photos p JOIN trip_stops s ON p.stop_id=s.id
   WHERE p.id=NEW.cover_photo_id AND s.trip_id=NEW.id AND p.user_id=NEW.user_id
 ) THEN RAISE EXCEPTION 'Invalid cover' USING ERRCODE='23503'; END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER check_cover BEFORE INSERT OR UPDATE OF cover_photo_id ON trips
 FOR EACH ROW EXECUTE FUNCTION validate_cover();
--> statement-breakpoint
CREATE FUNCTION enqueue_photo_cleanup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO photo_cleanup(object_key) VALUES (OLD.object_key) ON CONFLICT DO NOTHING;
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER cleanup_photo AFTER DELETE ON photos FOR EACH ROW EXECUTE FUNCTION enqueue_photo_cleanup();
