import type {
  Automation,
  AutomationAction,
  AutomationCondition,
  AutomationKind,
  AutomationTrigger,
  SaveAutomationInput,
} from "@/fetchers/automation/types";
import { emptyTrigger } from "./catalog";

export type AutomationDraft = {
  id?: string;
  name: string;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
};

export function newDraft(kind: AutomationKind): AutomationDraft {
  return { name: "", trigger: emptyTrigger(kind), conditions: [], actions: [] };
}

export function draftFromAutomation(automation: Automation): AutomationDraft {
  return {
    id: automation.id,
    name: automation.name,
    trigger: automation.trigger,
    conditions: automation.conditions,
    actions: automation.actions,
  };
}

export function isButtonKind(kind: AutomationKind) {
  return kind === "manual_card" || kind === "manual_board";
}

const NAME_LIMIT = 200;

// Rules may leave the name blank: the sentence is the description.
export function toSaveInput(
  draft: AutomationDraft,
  sentence: string,
): SaveAutomationInput {
  const name = draft.name.trim() || sentence.trim();
  return {
    name: name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1)}…` : name,
    trigger: draft.trigger,
    conditions: draft.conditions,
    actions: draft.actions,
  };
}
