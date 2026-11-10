import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { setCustomField } from "./set-custom-field";
import { executorContext } from "./test-context";

const { setCustomFieldValue } = vi.hoisted(() => ({
  setCustomFieldValue: vi.fn(),
}));
vi.mock("../../../custom-field/controllers/set-custom-field-value", () => ({
  default: setCustomFieldValue,
}));

describe("setCustomField", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sets the value through the custom-field controller", async () => {
    await setCustomField.execute(
      { type: "set_custom_field", fieldId: "field-1", value: "42" },
      executorContext(),
    );
    expect(setCustomFieldValue).toHaveBeenCalledWith("task-1", "field-1", "42");
  });

  it("clears the field for a null value", async () => {
    await setCustomField.execute(
      { type: "set_custom_field", fieldId: "field-1", value: null },
      executorContext(),
    );
    expect(setCustomFieldValue).toHaveBeenCalledWith("task-1", "field-1", "");
  });
});
