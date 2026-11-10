import createComment from "../../../comment/controllers/create-comment";
import type { AutomationAction } from "../../definition/actions";
import { renderTemplate } from "../../render-template";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "add_comment" }>;

export const addComment: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task, actingUserId, vars }) {
    await createComment(
      task.id,
      actingUserId,
      renderTemplate(action.template, vars),
    );
    return SUCCEEDED;
  },
};
