CREATE TABLE "instance_branding" (
	"kind" text PRIMARY KEY NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "instance_settings" ADD COLUMN "hide_powered_by" boolean DEFAULT false NOT NULL;