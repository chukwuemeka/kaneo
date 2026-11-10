import { z } from "../../../openapi";

// Confirmation is derived from the actions (destructive steps, or a board
// run touching more than one task), so it is not stored.
export const manualBoardTriggerSchema = z.object({
  kind: z.literal("manual_board"),
});
