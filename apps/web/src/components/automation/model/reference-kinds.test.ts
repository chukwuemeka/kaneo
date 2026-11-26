import { describe, expect, it } from "vite-plus/test";
import { moveTargetProjectId, referenceKinds } from "./reference-kinds";

describe("referenceKinds", () => {
  it("lists only the lists a sentence names", () => {
    expect(
      referenceKinds({
        trigger: { kind: "event", event: "task.created" },
        conditions: [],
        actions: [{ type: "unassign" }],
      }),
    ).toEqual(new Set());
    expect(
      referenceKinds({
        trigger: { kind: "event", event: "task.moved", toColumnId: "c1" },
        conditions: [{ type: "has_label", labelId: "l1" }],
        actions: [
          {
            type: "post_to_channel",
            integrationId: "i1",
            messageTemplate: "x",
          },
        ],
      }),
    ).toEqual(new Set(["column", "label", "channel"]));
  });
});

describe("move_to_project references", () => {
  const trigger = { kind: "manual_card" } as const;

  it("loads projects, and the target's columns only for a column", () => {
    expect(
      referenceKinds({
        trigger,
        conditions: [],
        actions: [{ type: "move_to_project", targetProjectId: "p1" }],
      }),
    ).toEqual(new Set(["project"]));
    const withColumn = {
      trigger,
      conditions: [],
      actions: [
        {
          type: "move_to_project" as const,
          targetProjectId: "p1",
          targetColumnId: "c1",
        },
      ],
    };
    expect(referenceKinds(withColumn)).toEqual(
      new Set(["project", "targetColumn"]),
    );
    expect(moveTargetProjectId(withColumn)).toBe("p1");
  });
});
