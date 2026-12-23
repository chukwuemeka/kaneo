import { z } from "../../openapi";

export const templateSchema = z.string().trim().min(1).max(5000).openapi({
  description:
    "Text with {{task.title}}, {{task.number}}, {{task.key}}, {{task.url}}, {{task.status}}, {{task.assignee}}, {{task.priority}}, {{task.dueDate}} or {{actor.name}} placeholders. Templates have no logic.",
});
