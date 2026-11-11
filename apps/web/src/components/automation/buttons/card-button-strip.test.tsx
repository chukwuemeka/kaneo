import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { CardButtonStrip } from "./card-button-strip";
import { useRunningButtons } from "./running-buttons-store";
import { makeButton } from "./test-mocks";

const m = vi.hoisted(() => ({
  buttons: [] as unknown[],
  run: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { name?: string }) =>
      options?.name ? `${key}:${options.name}` : key,
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/">{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/toast", () => ({ toast: m.toast }));
vi.mock("@/hooks/queries/automation/use-automation-buttons", () => ({
  useAutomationButtons: () => ({ data: m.buttons }),
}));
vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: () => ({ data: [{ id: "done", isFinal: true }] }),
}));
vi.mock("@/hooks/mutations/automation/use-run-automation", () => ({
  useRunAutomation: () => ({ mutateAsync: m.run }),
}));
vi.mock("@/components/automation/references/use-describe-automation", () => ({
  useDescribeAutomation: () => "Move to Done",
}));

const strip = () =>
  render(<CardButtonStrip taskId="t1" projectId="p1" workspaceId="w1" />);
const runLabel = (name: string) => `tasks:automationButtons.runButton:${name}`;

describe("CardButtonStrip", () => {
  afterEach(() => {
    cleanup();
    m.buttons = [];
    m.run.mockReset();
    useRunningButtons.setState({ running: {} });
    for (const fn of Object.values(m.toast)) fn.mockReset();
  });

  it("renders nothing without card buttons", () => {
    const { container } = strip();
    expect(container.innerHTML).toBe("");
  });

  it("runs a safe button at once and toasts the summary", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Ship it" })];
    m.run.mockResolvedValue({
      runId: "r1",
      status: "succeeded",
      taskCount: 1,
      stepResults: [],
      error: null,
    });
    strip();

    fireEvent.click(screen.getByRole("button", { name: runLabel("Ship it") }));

    await waitFor(() =>
      expect(m.toast.success).toHaveBeenCalledWith(
        "tasks:automationButtons.toast.succeeded:Ship it",
        { action: undefined },
      ),
    );
    expect(m.run).toHaveBeenCalledWith({ id: "b1", target: { taskId: "t1" } });
  });

  it("confirms a move into a final column before running", async () => {
    m.buttons = [
      makeButton({
        id: "b1",
        name: "Done",
        actions: [{ type: "move_to_column", columnId: "done" }],
      } as never),
    ];
    m.run.mockResolvedValue({
      runId: "r1",
      status: "succeeded",
      taskCount: 1,
      stepResults: [],
      error: null,
    });
    strip();

    fireEvent.click(screen.getByRole("button", { name: runLabel("Done") }));
    expect(m.run).not.toHaveBeenCalled();
    expect(await screen.findByText("Move to Done")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", {
        name: "tasks:automationButtons.confirm.runSingle",
      }),
    );
    await waitFor(() => expect(m.run).toHaveBeenCalled());
  });

  it("keeps a button it can't run focusable, with the reason", () => {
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
    strip();

    const button = screen.getByRole("button", { name: runLabel("Escalate") });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(button);
    expect(m.run).not.toHaveBeenCalled();
  });

  it("words a rejected run", async () => {
    const { HttpError } = await import("@/lib/http-error");
    m.buttons = [makeButton({ id: "b1", name: "Ship it" })];
    m.run.mockRejectedValue(new HttpError(403, "Forbidden"));
    strip();

    fireEvent.click(screen.getByRole("button", { name: runLabel("Ship it") }));

    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith(
        "tasks:automationButtons.reason.permission",
      ),
    );
  });

  it("puts buttons past the fourth under More", () => {
    m.buttons = ["a", "b", "c", "d", "e"].map((id) =>
      makeButton({ id, name: id.toUpperCase() }),
    );
    strip();
    expect(screen.queryByRole("button", { name: runLabel("E") })).toBeNull();
    expect(
      screen.getByRole("button", { name: /tasks:automationButtons.more/ }),
    ).toBeTruthy();
  });

  it("returns focus to the button after the confirm closes", async () => {
    m.buttons = [
      makeButton({
        id: "b1",
        name: "Done",
        actions: [{ type: "unassign" }],
      } as never),
    ];
    strip();
    const button = screen.getByRole("button", { name: runLabel("Done") });
    button.focus();
    fireEvent.click(button);

    fireEvent.click(
      await screen.findByRole("button", { name: "common:actions.cancel" }),
    );

    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(m.run).not.toHaveBeenCalled();
  });

  it("shows why an overflow button can't run as visible text", async () => {
    m.buttons = ["a", "b", "c", "d"]
      .map((id) => makeButton({ id, name: id.toUpperCase() }))
      .concat(
        makeButton({
          id: "e",
          name: "E",
          state: {
            automationId: "e",
            canRun: false,
            reason: "permission",
            blockedActionIndex: 0,
          },
        }),
      );
    strip();
    fireEvent.click(
      screen.getByRole("button", { name: /tasks:automationButtons.more/ }),
    );

    expect(
      await screen.findByText("tasks:automationButtons.reason.permission"),
    ).toBeTruthy();
    const item = screen.getByRole("menuitem", { name: /E/ });
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });

  it("won't start a run while another is going on the same task", () => {
    m.buttons = [makeButton({ id: "b1", name: "Ship it" })];
    // The command palette already started one on this task.
    useRunningButtons.getState().start("t1", "other");
    strip();

    fireEvent.click(screen.getByRole("button", { name: runLabel("Ship it") }));
    expect(m.run).not.toHaveBeenCalled();
  });
});
