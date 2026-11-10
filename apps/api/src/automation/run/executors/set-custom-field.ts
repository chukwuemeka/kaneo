import setCustomFieldValue from "../../../custom-field/controllers/set-custom-field-value";
import type { AutomationAction } from "../../definition/actions";
import { type ActionExecutor, SUCCEEDED } from "../types";

type Action = Extract<AutomationAction, { type: "set_custom_field" }>;

export const setCustomField: ActionExecutor<Action> = {
  permissions: () => ({ task: ["update"] }),
  async execute(action, { task }) {
    // The controller validates the field belongs to the task's project and
    // the value fits its type; an empty string clears it.
    await setCustomFieldValue(task.id, action.fieldId, action.value ?? "");
    return SUCCEEDED;
  },
};
