import type { client } from "@kaneo/libs";
import type { InferResponseType } from "hono/client";

export type Checklist = InferResponseType<
  (typeof client.checklist.task)[":taskId"]["$get"],
  200
>[number];

export type ChecklistItem = Checklist["items"][number];
