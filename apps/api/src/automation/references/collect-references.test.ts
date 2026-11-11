import { describe, expect, it } from "vite-plus/test";
import { collectReferences } from "./collect-references";

describe("collectReferences", () => {
  it("marks a sort's custom field as needing a number field", () => {
    const refs = collectReferences({
      trigger: { kind: "manual_board" },
      conditions: [],
      actions: [
        {
          type: "sort_column",
          by: "custom_field",
          direction: "asc",
          fieldId: "field-1",
        },
        { type: "set_custom_field", fieldId: "field-2", value: "x" },
      ],
    } as never);
    expect([...refs.fieldIds]).toEqual(["field-1", "field-2"]);
    expect([...refs.numberFieldIds]).toEqual(["field-1"]);
  });
});
