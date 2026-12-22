CREATE TABLE "automation_delivery" (
	"id" text PRIMARY KEY NOT NULL,
	"automation_id" text NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"status_code" integer,
	"error_code" text,
	"next_attempt_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "automation_webhook_secret" (
	"automation_id" text PRIMARY KEY NOT NULL,
	"signing_secret" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "automation_delivery" ADD CONSTRAINT "automation_delivery_automation_id_automation_id_fk" FOREIGN KEY ("automation_id") REFERENCES "public"."automation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "automation_webhook_secret" ADD CONSTRAINT "automation_webhook_secret_automation_id_automation_id_fk" FOREIGN KEY ("automation_id") REFERENCES "public"."automation"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "automation_delivery_due_idx" ON "automation_delivery" USING btree ("state","next_attempt_at");--> statement-breakpoint
CREATE INDEX "automation_delivery_history_idx" ON "automation_delivery" USING btree ("automation_id","created_at");