import { describe, expect, it } from "vite-plus/test";
import { referenceKinds } from "./reference-kinds";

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
