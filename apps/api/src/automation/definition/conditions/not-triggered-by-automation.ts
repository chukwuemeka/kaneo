import { z } from "../../../openapi";

export const notTriggeredByAutomationConditionSchema = z.object({
  type: z.literal("not_triggered_by_automation"),
});
