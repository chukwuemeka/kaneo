import type { ChatIntegrationType } from "./channel-escape";

// Recipients are re-checked at delivery; addresses are looked up then, so the
// queue never stores an email address.
export type EmailDeliveryPayload = {
  userIds: string[];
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
