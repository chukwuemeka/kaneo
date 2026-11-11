import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AutomationStepError } from "../types";
import { callWebhook } from "./call-webhook";
import { executorContext } from "./test-context";

const { secret, enqueue } = vi.hoisted(() => ({
  secret: vi.fn(),
  enqueue: vi.fn(),
}));
vi.mock("../../delivery/webhook-secret", () => ({
  loadAutomationWebhookSecret: secret,
}));
vi.mock("../../delivery/enqueue-delivery", () => ({
  enqueueDelivery: enqueue,
}));

const action = {
  type: "call_webhook" as const,
  url: "https://hooks.example.com/kaneo",
};

describe("callWebhook", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fails without a signing secret", async () => {
    secret.mockResolvedValue(null);
    await expect(
      callWebhook.execute(action, executorContext()),
    ).rejects.toBeInstanceOf(AutomationStepError);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it("queues a payload with project-visible fields only", async () => {
    secret.mockResolvedValue("kaneo-enc:...");
    await callWebhook.execute(
      action,
      executorContext({
        task: { description: "private notes", userId: "member-9" } as never,
      }),
    );
    const [, delivery] = enqueue.mock.calls[0]!;
    expect(delivery.kind).toBe("webhook");
    expect(delivery.payload.url).toBe(action.url);
    expect(Object.keys(delivery.payload.body.task).sort()).toEqual([
      "dueDate",
      "id",
      "number",
      "priority",
      "status",
      "title",
      "url",
    ]);
    const json = JSON.stringify(delivery.payload);
    expect(json).not.toContain("private notes");
    expect(json).not.toContain("kaneo-enc");
  });
});
