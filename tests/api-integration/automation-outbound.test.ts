import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { sendDelivery } from "../../apps/api/src/automation/delivery/send-delivery";
import { rotateAutomationWebhookSecret } from "../../apps/api/src/automation/delivery/webhook-secret";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

beforeEach(resetTestDatabase);

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(path, init);

async function ownerProject() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const fixture = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  mockAuthenticatedSession(owner.user);
  return { owner, ...fixture };
}

describe("call_webhook SSRF validation", () => {
  it.each([
    "http://127.0.0.1/hook",
    "http://169.254.169.254/latest/meta-data",
    "http://10.0.0.5/hook",
    "https://user:pass@example.com/hook",
  ])("rejects %s on save", async (url) => {
    const { project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const response = await api(`/automation/project/${project.id}`, {
      method: "POST",
      body: {
        name: "Hook",
        trigger: { kind: "manual_card" },
        actions: [{ type: "call_webhook", url }],
      },
    });
    expect(response.status).toBe(400);
  });

  it("fails a queued delivery whose URL is not public", async () => {
    vi.stubEnv("NOTIFICATION_SECRET_ENCRYPTION_KEY", "a".repeat(64));
    const { project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    // Inserted directly: as if DNS changed after the rule was saved.
    const [automation] = await db
      .insert(schema.automationTable)
      .values({
        projectId: project.id,
        name: "Hook",
        kind: "manual_card",
        trigger: { kind: "manual_card" },
        actions: [{ type: "call_webhook", url: "http://127.0.0.1/hook" }],
      })
      .returning();
    await rotateAutomationWebhookSecret(automation!.id);
    const [delivery] = await db
      .insert(schema.automationDeliveryTable)
      .values({
        automationId: automation!.id,
        kind: "webhook",
        payload: { url: "http://127.0.0.1/hook", body: {} },
      })
      .returning();
    expect(await sendDelivery()).toBe(true);
    const row = await db.query.automationDeliveryTable.findFirst({
      where: eq(schema.automationDeliveryTable.id, delivery!.id),
    });
    expect(row).toMatchObject({
      state: "failed",
      errorCode: "destination",
      attempts: 1,
    });
  });
});

describe("webhook secret", () => {
  it("is returned by rotate only, never in the automation", async () => {
    vi.stubEnv("NOTIFICATION_SECRET_ENCRYPTION_KEY", "a".repeat(64));
    const { project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const created = await api(`/automation/project/${project.id}`, {
      method: "POST",
      body: {
        name: "Rule",
        trigger: { kind: "manual_card" },
        actions: [{ type: "unassign" }],
      },
    });
    const { id } = (await created.json()) as { id: string };
    const rotated = await api(`/automation/${id}/webhook-secret`, {
      method: "POST",
    });
    expect(rotated.status).toBe(200);
    const { secret } = (await rotated.json()) as { secret: string };
    const fetched = await api(`/automation/${id}`);
    expect(await fetched.text()).not.toContain(secret);
  });
});
