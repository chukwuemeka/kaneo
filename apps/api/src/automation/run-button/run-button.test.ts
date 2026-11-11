import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { runButton } from "./run-button";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  can: vi.fn(),
  runAutomation: vi.fn(),
  runBoardBatch: vi.fn(),
  resolveCardTask: vi.fn(),
  resolveBoardTasks: vi.fn(),
  loadProjectTasks: vi.fn(),
  take: vi.fn(),
}));

vi.mock("../../database", () => ({
  default: { query: { automationTable: { findFirst: mocks.findFirst } } },
}));
vi.mock("../run", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../run")>()),
  memberPermissionChecker: async () => mocks.can,
  runAutomation: mocks.runAutomation,
}));
vi.mock("../run/run-queries", () => ({
  loadProjectTasks: mocks.loadProjectTasks,
}));
vi.mock("./board-batch", () => ({ runBoardBatch: mocks.runBoardBatch }));
vi.mock("./board-rate-limit", () => ({
  boardRunLimiter: { take: mocks.take },
}));
vi.mock("./resolve-run-tasks", () => ({
  resolveCardTask: mocks.resolveCardTask,
  resolveBoardTasks: mocks.resolveBoardTasks,
}));

const button = (overrides: Record<string, unknown> = {}) => ({
  id: "auto-1",
  projectId: "project-1",
  name: "Button",
  kind: "manual_card",
  enabled: true,
  conditions: [],
  actions: [{ type: "unassign" }],
  createdBy: "author",
  ...overrides,
});

const input = (target = {}) => ({
  automationId: "auto-1",
  workspaceId: "ws-1",
  userId: "user-1",
  target,
});

describe("runButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.can.mockReturnValue(true);
    mocks.take.mockReturnValue(true);
  });

  it("rejects a member missing a step's permission", async () => {
    mocks.findFirst.mockResolvedValue(button());
    mocks.can.mockReturnValue(false);
    await expect(runButton(input({ taskId: "t1" }))).rejects.toMatchObject({
      status: 403,
    });
    expect(mocks.runAutomation).not.toHaveBeenCalled();
  });

  it("rejects event rules and turned-off buttons", async () => {
    mocks.findFirst.mockResolvedValueOnce(button({ kind: "event" }));
    await expect(runButton(input())).rejects.toMatchObject({ status: 400 });
    mocks.findFirst.mockResolvedValueOnce(button({ enabled: false }));
    await expect(runButton(input())).rejects.toMatchObject({ status: 400 });
  });

  it("runs a card button on the resolved task", async () => {
    mocks.findFirst.mockResolvedValue(button());
    mocks.resolveCardTask.mockResolvedValue("t1");
    await runButton(input({ taskId: "t1" }));
    expect(mocks.runAutomation).toHaveBeenCalledWith(
      expect.objectContaining({ id: "auto-1" }),
      expect.objectContaining({ task: { id: "t1" } }),
    );
  });

  it("batches a board button with bulk-writable steps", async () => {
    mocks.findFirst.mockResolvedValue(button({ kind: "manual_board" }));
    mocks.resolveBoardTasks.mockResolvedValue(["t1", "t2"]);
    mocks.loadProjectTasks.mockResolvedValue([{ id: "t1" }, { id: "t2" }]);
    await runButton(input());
    expect(mocks.runBoardBatch).toHaveBeenCalledWith(
      expect.objectContaining({ id: "auto-1" }),
      ["t1", "t2"],
      "user-1",
    );
  });

  it("runs other board buttons task by task", async () => {
    mocks.findFirst.mockResolvedValue(
      button({
        kind: "manual_board",
        actions: [{ type: "add_comment", content: "Hi" }],
      }),
    );
    mocks.resolveBoardTasks.mockResolvedValue(["t1"]);
    await runButton(input());
    expect(mocks.runAutomation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ taskIds: ["t1"] }),
    );
  });

  it("rate limits board runs per project", async () => {
    mocks.findFirst.mockResolvedValue(button({ kind: "manual_board" }));
    mocks.resolveBoardTasks.mockResolvedValue(["t1"]);
    mocks.take.mockReturnValue(false);
    await expect(runButton(input())).rejects.toMatchObject({ status: 429 });
  });
});
