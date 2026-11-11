import { HTTPException } from "hono/http-exception";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { deliverWebhook, WEBHOOK_TIMEOUT_MS } from "./deliver-webhook";
import { DeliveryError } from "./delivery-error";
import type { WebhookDeliveryPayload } from "./payloads";
import { signPayload } from "./sign-payload";

const { validate, send, secret } = vi.hoisted(() => ({
  validate: vi.fn(),
  send: vi.fn(),
  secret: vi.fn(),
}));
vi.mock("../../admin/webhooks/validate-webhook-url", () => ({
  validateWebhookUrl: validate,
}));
vi.mock("../../utils/outbound-request", () => ({
  sendOutboundRequest: send,
  OutboundRequestError: class extends Error {},
}));
vi.mock("./webhook-secret", () => ({ loadAutomationWebhookSecret: secret }));
vi.mock("../../notification-preferences/secrets", () => ({
  decryptSecret: (value: string | null) => value?.replace("enc:", "") ?? null,
}));

const payload = {
  url: "https://hooks.example.com/kaneo",
  body: { event: "automation.call_webhook" },
} as unknown as WebhookDeliveryPayload;

describe("deliverWebhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    secret.mockResolvedValue("enc:shh");
    send.mockResolvedValue(200);
  });

  it("refuses a URL that now resolves to a private address", async () => {
    validate.mockRejectedValue(new HTTPException(400));
    await expect(
      deliverWebhook(payload, "automation-1", "delivery-1"),
    ).rejects.toEqual(new DeliveryError("destination"));
    expect(send).not.toHaveBeenCalled();
  });

  it("signs the body and sends with a timeout and the socket-level check", async () => {
    validate.mockResolvedValue(payload.url);
    await deliverWebhook(payload, "automation-1", "delivery-1");
    const [url, init, options] = send.mock.calls[0]!;
    expect(url).toBe(payload.url);
    const headers = init.headers as Record<string, string>;
    expect(headers["x-kaneo-signature"]).toBe(
      signPayload("shh", headers["x-kaneo-timestamp"]!, init.body),
    );
    expect(headers["x-kaneo-delivery"]).toBe("delivery-1");
    expect(JSON.stringify(init)).not.toContain("shh");
    expect(options).toMatchObject({
      publicDestination: true,
      timeoutMs: WEBHOOK_TIMEOUT_MS,
    });
  });

  it("fails without a secret", async () => {
    validate.mockResolvedValue(payload.url);
    secret.mockResolvedValue(null);
    await expect(
      deliverWebhook(payload, "automation-1", "delivery-1"),
    ).rejects.toEqual(new DeliveryError("signing"));
  });
});
