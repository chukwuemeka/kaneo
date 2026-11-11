import { ContextMenu } from "@base-ui/react/context-menu";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { useCardButtonRequests } from "./card-button-requests-store";
import { RunButtonSubmenu } from "./run-button-submenu";
import { useRunningButtons } from "./running-buttons-store";
import { makeButton } from "./test-mocks";

const m = vi.hoisted(() => ({ buttons: [] as unknown[] }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/automation/use-automation-buttons", () => ({
  useAutomationButtons: () => ({ data: m.buttons }),
}));

// The submenu renders inside an open context menu, as on a task card.
function renderOpen() {
  return render(
    <ContextMenu.Root open>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <RunButtonSubmenu taskId="t1" projectId="p1" workspaceId="w1" />
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>,
  );
}

async function openSubmenu() {
  renderOpen();
  fireEvent.click(
    await screen.findByText("tasks:automationButtons.runButtonMenu"),
  );
}

describe("RunButtonSubmenu", () => {
  afterEach(() => {
    cleanup();
    m.buttons = [];
    useRunningButtons.setState({ running: {} });
    useCardButtonRequests.setState({ request: null });
  });

  it("is hidden when the project has no card buttons", () => {
    renderOpen();
    expect(
      screen.queryByText("tasks:automationButtons.runButtonMenu"),
    ).toBeNull();
  });

  it("hands a picked button to the run host for this task", async () => {
    const button = makeButton({ id: "b1", name: "Ship it" });
    m.buttons = [button];
    await openSubmenu();

    fireEvent.click(await screen.findByText("Ship it"));

    expect(useCardButtonRequests.getState().request).toEqual({
      projectId: "p1",
      workspaceId: "w1",
      run: { button, target: { taskId: "t1" }, scope: "t1" },
    });
  });

  it("keeps a button it can't run focusable and shows why", async () => {
    m.buttons = [
      makeButton({
        id: "b1",
        name: "Escalate",
        state: {
          automationId: "b1",
          canRun: false,
          reason: "permission",
          blockedActionIndex: 0,
        },
      }),
    ];
    await openSubmenu();

    expect(
      await screen.findByText("tasks:automationButtons.reason.permission"),
    ).toBeTruthy();
    const item = screen.getByRole("menuitem", { name: /Escalate/ });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(item);
    expect(useCardButtonRequests.getState().request).toBeNull();
  });

  it("refuses a second run while one is going on the task", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Ship it" })];
    useRunningButtons.getState().start("t1", "other");
    await openSubmenu();

    expect(
      await screen.findByText("tasks:automationButtons.alreadyRunning"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: /Ship it/ }));
    expect(useCardButtonRequests.getState().request).toBeNull();
  });
});
