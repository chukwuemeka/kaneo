CREATE TABLE "column_watch" (
	"column_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "column_watch_column_id_user_id_pk" PRIMARY KEY("column_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "column_watch" ADD CONSTRAINT "column_watch_column_id_column_id_fk" FOREIGN KEY ("column_id") REFERENCES "public"."column"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "column_watch" ADD CONSTRAINT "column_watch_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "column_watch_userId_idx" ON "column_watch" USING btree ("user_id");