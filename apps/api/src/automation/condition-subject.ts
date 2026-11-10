// The task facts conditions read. The runner loads these once per run.
export type ConditionTask = {
  columnId: string | null;
  columnIsFinal: boolean;
  labelIds: readonly string[];
  assigneeId: string | null;
  priority: string;
  dueDate: Date | null;
  // Custom field id → stored value; a missing key means no value.
  customFieldValues: Readonly<Record<string, string | null>>;
};

export type ConditionContext = {
  now: Date;
  // User whose change or click started the run, if any.
  triggeredByUserId: string | null;
  // True when an automation's own change started this run.
  triggeredByAutomation: boolean;
};
