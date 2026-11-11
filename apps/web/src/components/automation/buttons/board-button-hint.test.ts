import { describe, expect, it } from "vite-plus/test";
import { boardButtonHint } from "./board-button-hint";
import { makeButton } from "./test-mocks";

const t = (key: string) => key.split(".").at(-1) ?? key;
const button = makeButton({ id: "b1", name: "Sort" });

describe("boardButtonHint", () => {
  it("explains why a board button can't run", () => {
    expect(
      boardButtonHint(
        makeButton({
          id: "b2",
          name: "X",
          state: {
            automationId: "b2",
            canRun: false,
            reason: "unsupported",
            blockedActionIndex: 1,
          },
        }),
        3,
        t,
      ),
    ).toBe("unsupported");
    expect(boardButtonHint(button, null, t)).toBe("boardLoading");
    expect(boardButtonHint(button, 0, t)).toBe("noVisibleTasks");
    expect(boardButtonHint(button, 501, t)).toBe("tooMany");
  });

  it("is null when the button can run", () => {
    expect(boardButtonHint(button, 3, t)).toBeNull();
  });
});
