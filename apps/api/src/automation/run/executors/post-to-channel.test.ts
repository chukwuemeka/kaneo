import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AutomationStepError } from "../types";
import { postToChannel } from "./post-to-channel";
import { executorContext } from "./test-context";

const { integration, enqueue } = vi.hoisted(() => ({
  integration: vi.fn(),
  enqueue: vi.fn(),
}));
vi.mock("../../../database", () => ({
  default: { select: () => ({ from: () => ({ where: integration }) }) },
}));
vi.mock("../../../plugins/active-integration-condition", () => ({
  activeIntegrationCondition: () => undefined,
}));
vi.mock("../../delivery/enqueue-delivery", () => ({
  enqueueDelivery: enqueue,
}));

const action = {
  type: "post_to_channel" as const,
  integrationId: "integration-1",
  messageTemplate: "*Shipped* {{task.title}}",
};

describe("postToChannel", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders with the channel's escaping and queues the post", async () => {
    integration.mockResolvedValue([{ type: "slack" }]);
    await postToChannel.execute(
      action,
      executorContext({
        vars: {
          task: {
            title: "<!here> & co",
            number: 1,
            url: "u",
            key: "WEB-7",
            status: "To do",
            assignee: null,
            priority: "low",
            dueDate: null,
          },
          actor: { name: "Ada" },
        },
      }),
    );
    const [, delivery] = enqueue.mock.calls[0]!;
    expect(delivery).toEqual({
      kind: "channel",
      payload: {
        integrationId: "integration-1",
        integrationType: "slack",
        text: "*Shipped* &lt;!here&gt; &amp; co",
      },
    });
  });

  it("escapes the Telegram template text as well as values", async () => {
    integration.mockResolvedValue([{ type: "telegram" }]);
    await postToChannel.execute(
      { ...action, messageTemplate: "<b>Done</b> <oops {{task.title}}" },
      executorContext(),
    );
    const [, delivery] = enqueue.mock.calls[0]!;
    expect(delivery.payload.text).toBe(
      "&lt;b&gt;Done&lt;/b&gt; &lt;oops Ship it",
    );
  });

  it("fails when the integration is gone or not a chat integration", async () => {
    integration.mockResolvedValue([]);
    await expect(
      postToChannel.execute(action, executorContext()),
    ).rejects.toBeInstanceOf(AutomationStepError);
    integration.mockResolvedValue([{ type: "github" }]);
    await expect(
      postToChannel.execute(action, executorContext()),
    ).rejects.toBeInstanceOf(AutomationStepError);
    expect(enqueue).not.toHaveBeenCalled();
  });
});
