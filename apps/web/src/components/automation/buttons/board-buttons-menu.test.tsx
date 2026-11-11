import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { HttpError } from "@/lib/http-error";
import { BoardButtonsMenu } from "./board-buttons-menu";
import { makeButton } from "./test-mocks";

const m = vi.hoisted(() => ({
  buttons: [] as unknown[],
  enabled: [] as boolean[],
  canManage: false,
  run: vi.fn(),
  count: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/toast", () => ({ toast: m.toast }));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateProjects: () => m.canManage }),
}));
vi.mock("@/hooks/queries/automation/use-automation-buttons", () => ({
  useAutomationButtons: (
    _projectId: string,
    _kind: string,
    { enabled }: { enabled: boolean },
  ) => {
    m.enabled.push(enabled);
    return enabled
      ? { data: m.buttons, isSuccess: true }
      : { data: undefined, isSuccess: false };
  },
}));
vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: () => ({ data: [] }),
}));
vi.mock("@/hooks/mutations/automation/use-run-automation", () => ({
  useRunAutomation: () => ({ mutateAsync: m.run }),
}));
vi.mock("@/fetchers/automation/count-board-matches", () => ({
  default: m.count,
}));
vi.mock("@/components/automation/references/use-describe-automation", () => ({
  useDescribeAutomation: () => "Sort column",
}));

const board = (count: number) => ({
  columns: [
    { tasks: Array.from({ length: count }, (_, i) => ({ id: `t${i}` })) },
  ],
});

async function openAndPick(count: number, name = "Sort") {
  render(
    <BoardButtonsMenu projectId="p1" workspaceId="w1" board={board(count)} />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: /tasks:automationButtons.boardMenu/ }),
  );
  fireEvent.click(await screen.findByText(name));
}

describe("BoardButtonsMenu", () => {
  afterEach(() => {
    cleanup();
    m.buttons = [];
    m.enabled = [];
    m.canManage = false;
    m.run.mockReset();
    m.count.mockReset();
    for (const fn of Object.values(m.toast)) fn.mockReset();
  });

  it("loads buttons for managers only once opened", async () => {
    m.canManage = true;
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    render(
      <BoardButtonsMenu projectId="p1" workspaceId="w1" board={board(1)} />,
    );
    expect(m.enabled.every((value) => !value)).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: /tasks:automationButtons.boardMenu/ }),
    );
    expect(await screen.findByText("Sort")).toBeTruthy();
  });

  it("confirms with the matching count, then runs on the visible tasks", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    m.count.mockResolvedValue({ taskCount: 3, matchingCount: 2 });
    m.run.mockResolvedValue({
      runId: "r1",
      status: "succeeded",
      taskCount: 2,
      stepResults: [],
      error: null,
    });
    await openAndPick(3);

    expect(m.count).toHaveBeenCalledWith("b1", {
      taskIds: ["t0", "t1", "t2"],
    });
    const confirm = await screen.findByRole("button", {
      name: 'tasks:automationButtons.confirm.run:{"count":2}',
    });
    expect(m.run).not.toHaveBeenCalled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(m.run).toHaveBeenCalledWith({
        id: "b1",
        target: { taskIds: ["t0", "t1", "t2"] },
      }),
    );
    await waitFor(() =>
      expect(m.toast.success).toHaveBeenCalledWith(
        'tasks:automationButtons.toast.succeededBoard:{"name":"Sort","count":2}',
        { action: undefined },
      ),
    );
  });

  it("runs a safe button on one matching task without asking", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    m.count.mockResolvedValue({ taskCount: 3, matchingCount: 1 });
    m.run.mockResolvedValue({
      runId: "r1",
      status: "succeeded",
      taskCount: 1,
      stepResults: [],
      error: null,
    });
    await openAndPick(3);
    await waitFor(() => expect(m.run).toHaveBeenCalled());
  });

  it("doesn't run when no visible task matches", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    m.count.mockResolvedValue({ taskCount: 3, matchingCount: 0 });
    await openAndPick(3);
    await waitFor(() =>
      expect(m.toast.info).toHaveBeenCalledWith(
        'tasks:automationButtons.toast.noMatches:{"name":"Sort"}',
      ),
    );
    expect(m.run).not.toHaveBeenCalled();
  });

  it("shows why a board button can't run, and keeps it focusable", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    await openAndPick(0);
    expect(
      await screen.findByText("tasks:automationButtons.noVisibleTasks"),
    ).toBeTruthy();
    const item = screen.getByRole("menuitem", { name: /Sort/ });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(m.count).not.toHaveBeenCalled();
  });

  it("hides the menu from non-managers when there are no board buttons", () => {
    const { container } = render(
      <BoardButtonsMenu projectId="p1" workspaceId="w1" board={board(1)} />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("refuses more than 500 visible tasks before calling the API", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    await openAndPick(501);
    expect(
      await screen.findByText(
        'tasks:automationButtons.toast.tooMany:{"limit":500}',
      ),
    ).toBeTruthy();
    expect(m.count).not.toHaveBeenCalled();
    expect(m.run).not.toHaveBeenCalled();
  });

  it("words the rate limit", async () => {
    m.buttons = [makeButton({ id: "b1", name: "Sort", kind: "manual_board" })];
    m.count.mockResolvedValue({ taskCount: 1, matchingCount: 1 });
    m.run.mockRejectedValue(new HttpError(429, "Too many"));
    await openAndPick(1);
    await waitFor(() =>
      expect(m.toast.error).toHaveBeenCalledWith(
        "tasks:automationButtons.toast.rateLimited",
      ),
    );
  });

  it("links managers to the automation settings", async () => {
    m.canManage = true;
    render(
      <BoardButtonsMenu projectId="p1" workspaceId="w1" board={board(1)} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /tasks:automationButtons.boardMenu/ }),
    );
    expect(
      await screen.findByText("tasks:automationButtons.manage"),
    ).toBeTruthy();
    expect(
      screen.getByText("tasks:automationButtons.noBoardButtons"),
    ).toBeTruthy();
  });
});
