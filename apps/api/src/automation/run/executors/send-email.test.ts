import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { SMTP_NOT_CONFIGURED, sendEmail } from "./send-email";
import { executorContext } from "./test-context";

const { members, enqueue, smtp } = vi.hoisted(() => ({
  members: vi.fn(),
  enqueue: vi.fn(),
  smtp: vi.fn(),
}));
vi.mock("@kaneo/email", () => ({ isSmtpConfigured: smtp }));
vi.mock("../../../database", () => ({
  default: { select: () => ({ from: () => ({ where: members }) }) },
}));
vi.mock("../../delivery/enqueue-delivery", () => ({
  enqueueDelivery: enqueue,
}));

const action = {
  type: "send_email" as const,
  recipients: {
    assignee: true,
    originator: false,
    mentioned: false,
    userIds: ["user-2", "outsider"],
  },
  subjectTemplate: "Done: {{task.title}}",
  bodyTemplate: "{{actor.name}} closed {{task.url}}",
};

describe("sendEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    smtp.mockReturnValue(true);
  });

  it("records a skipped step when SMTP is not configured", async () => {
    smtp.mockReturnValue(false);
    await expect(sendEmail.execute(action, executorContext())).resolves.toEqual(
      { status: "skipped", reason: SMTP_NOT_CONFIGURED },
    );
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("queues mail only for workspace members, never addresses", async () => {
    members.mockResolvedValue([{ userId: "user-2" }, { userId: "assignee-1" }]);
    const result = await sendEmail.execute(
      action,
      executorContext({ task: { userId: "assignee-1" } }),
    );
    expect(result).toEqual({ status: "succeeded" });
    // One row per recipient, so retries never re-send to someone else.
    expect(enqueue.mock.calls.map(([, d]) => d.payload.userId)).toEqual([
      "user-2",
      "assignee-1",
    ]);
    const [automationId, delivery] = enqueue.mock.calls[0]!;
    expect(automationId).toBe("automation-1");
    expect(delivery.kind).toBe("email");
    expect(delivery.payload.subject).toBe("Done: Ship it");
    expect(delivery.payload.body).toBe("Ada closed http://kaneo.test/task-1");
    expect(JSON.stringify(delivery.payload)).not.toContain("@");
  });

  it("skips when no recipient is a member", async () => {
    members.mockResolvedValue([]);
    const result = await sendEmail.execute(action, executorContext());
    expect(result).toEqual({ status: "skipped", reason: "No one to email" });
    expect(enqueue).not.toHaveBeenCalled();
  });
});
