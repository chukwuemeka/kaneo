import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { notificationRecipients, notifyMembers } from "./notify-members";
import { executorContext } from "./test-context";

const { createNotification } = vi.hoisted(() => ({
  createNotification: vi.fn(),
}));
const { members } = vi.hoisted(() => ({ members: vi.fn() }));
vi.mock("../../../database", () => ({
  default: {
    select: () => ({ from: () => ({ where: members }) }),
  },
}));
vi.mock("../../../notification/controllers/create-notification", () => ({
  default: createNotification,
}));

describe("notificationRecipients", () => {
  it("adds the assignee once and ignores an empty assignee", () => {
    const recipients = { assignee: true, watchers: false, userIds: ["a", "b"] };
    expect(notificationRecipients(recipients, "a")).toEqual(["a", "b"]);
    expect(notificationRecipients(recipients, null)).toEqual(["a", "b"]);
  });
});

describe("notifyMembers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("notifies each workspace member through the notification controller", async () => {
    members.mockResolvedValue([{ userId: "user-2" }, { userId: "user-3" }]);
    await notifyMembers.execute(
      {
        type: "notify_members",
        recipients: { assignee: true, watchers: false, userIds: ["user-3"] },
        messageTemplate: "{{task.title}} is ready",
      },
      executorContext({ task: { userId: "user-2" } }),
    );
    expect(createNotification).toHaveBeenCalledTimes(2);
    expect(createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-2",
        type: "automation_message",
        content: "Ship it is ready",
        resourceId: "task-1",
        resourceType: "task",
      }),
    );
  });

  it("skips recipients outside the workspace", async () => {
    members.mockResolvedValue([]);
    const result = await notifyMembers.execute(
      {
        type: "notify_members",
        recipients: { assignee: false, watchers: false, userIds: ["outsider"] },
        messageTemplate: "Hi",
      },
      executorContext(),
    );
    expect(result.status).toBe("skipped");
    expect(createNotification).not.toHaveBeenCalled();
  });

  it("skips when nobody qualifies", async () => {
    const result = await notifyMembers.execute(
      {
        type: "notify_members",
        recipients: { assignee: true, watchers: false, userIds: [] },
        messageTemplate: "Hi",
      },
      executorContext(),
    );
    expect(result.status).toBe("skipped");
    expect(createNotification).not.toHaveBeenCalled();
  });
});
