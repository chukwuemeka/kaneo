import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { addMembers } from "./add-members";
import { executorContext } from "./test-context";

const { addTaskMember, publishEvent } = vi.hoisted(() => ({
  addTaskMember: vi.fn(),
  publishEvent: vi.fn(),
}));
vi.mock("../../../task/controllers/add-task-member", () => ({
  default: addTaskMember,
}));
vi.mock("../../../events", () => ({ publishEvent }));
const task = { projectId: "project-1", title: "Ship it", status: "to-do" };
const added = { added: true, task, workspaceId: "workspace-1" };

describe("add_members", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    addTaskMember.mockResolvedValue(added);
  });

  it("adds users, the actor and the originator once each", async () => {
    const result = await addMembers.execute(
      {
        type: "add_members",
        users: ["u2", "u1"],
        actor: true,
        originator: true,
      },
      executorContext({ task: { createdBy: "u3" } }),
    );
    expect(result).toEqual({ status: "succeeded" });
    expect(addTaskMember.mock.calls.map(([call]) => call.userId)).toEqual([
      "u2",
      "u1",
      "user-1",
      "u3",
    ]);
    expect(publishEvent).toHaveBeenCalledTimes(1);
  });

  it("records people without access instead of failing", async () => {
    addTaskMember.mockRejectedValueOnce(
      new HTTPException(400, { message: "no access" }),
    );
    const result = await addMembers.execute(
      { type: "add_members", users: ["u2", "u4"] },
      executorContext(),
    );
    expect(result).toMatchObject({
      status: "succeeded",
      note: expect.stringContaining("u2"),
    });
  });

  it("skips when everyone is already a member", async () => {
    addTaskMember.mockResolvedValue({ ...added, added: false });
    const result = await addMembers.execute(
      { type: "add_members", users: ["u2"] },
      executorContext(),
    );
    expect(result).toEqual({ status: "skipped", reason: "Already members" });
    expect(publishEvent).not.toHaveBeenCalled();
  });

  it("notes a missing originator", async () => {
    const result = await addMembers.execute(
      { type: "add_members", users: [], originator: true },
      executorContext({ task: { createdBy: null } }),
    );
    expect(result).toMatchObject({ status: "skipped" });
  });
});
