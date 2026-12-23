ALTER TABLE "task" ADD COLUMN "created_by" text;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
UPDATE "task" SET "created_by" = "creator"."user_id"
FROM (
	SELECT DISTINCT ON ("activity"."task_id") "activity"."task_id", "activity"."user_id"
	FROM "activity"
	INNER JOIN "user" ON "user"."id" = "activity"."user_id"
	WHERE "activity"."type" = 'created'
	ORDER BY "activity"."task_id", "activity"."created_at" ASC, "activity"."id" ASC
) AS "creator"
WHERE "task"."id" = "creator"."task_id" AND "task"."created_by" IS NULL;
