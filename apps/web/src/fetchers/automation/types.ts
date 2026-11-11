import type { client } from "@kaneo/libs";
import type { InferRequestType, InferResponseType } from "hono/client";

type AutomationClient = (typeof client)["automation"];

export type Automation = InferResponseType<
  AutomationClient["project"][":projectId"]["$get"],
  200
>[number];
export type AutomationKind = Automation["kind"];
export type AutomationTrigger = Automation["trigger"];
export type AutomationCondition = Automation["conditions"][number];
export type AutomationAction = Automation["actions"][number];

export type AutomationRun = InferResponseType<
  AutomationClient["project"][":projectId"]["runs"]["$get"],
  200
>[number];
export type AutomationRunStatus = AutomationRun["status"];

export type SaveAutomationInput = InferRequestType<
  AutomationClient["project"][":projectId"]["$post"]
>["json"];
