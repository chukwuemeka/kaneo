import { z } from "../../openapi";

export const templateSchema = z.string().trim().min(1).max(5000).openapi({
  description:
    "Text with {{task.title}}, {{task.number}}, {{task.url}} or {{actor.name}} placeholders. Templates have no logic.",
});
