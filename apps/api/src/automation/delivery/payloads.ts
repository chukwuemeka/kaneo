import type { ChatIntegrationType } from "./channel-escape";

// One row per recipient, so a retry or a second worker never re-sends to
// someone already emailed. Membership is re-checked and the address looked
// up at delivery, so the queue never stores an email address.
export type EmailDeliveryPayload = {
  userId: string;
  workspaceId: string;
  projectId: string;
  subject: string;
  body: string;
  taskTitle: string;
  taskUrl: string;
};

// The integration's credentials are loaded at delivery, never queued.
export type ChannelDeliveryPayload = {
  integrationId: string;
  integrationType: ChatIntegrationType;
  text: string;
};

export type WebhookDeliveryPayload = {
  url: string;
  body: WebhookBody;
};

// Only fields any member who can see the project can see. No descriptions,
// custom fields or member emails.
export type WebhookBody = {
  event: "automation.call_webhook";
  // When the run queued the call, not when this attempt was sent; retries
  // repeat it. Receivers dedupe on the x-kaneo-delivery header.
  sentAt: string;
  automation: { id: string; name: string };
  workspaceId: string;
  projectId: string;
  task: {
    id: string;
    number: number | null;
    title: string;
    url: string;
    status: string;
    priority: string | null;
    dueDate: string | null;
  };
  actor: { name: string };
};

export type DeliveryPayload =
  | { kind: "email"; payload: EmailDeliveryPayload }
  | { kind: "channel"; payload: ChannelDeliveryPayload }
  | { kind: "webhook"; payload: WebhookDeliveryPayload };
