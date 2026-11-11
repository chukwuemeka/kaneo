import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { claimDelivery } from "../../apps/api/src/automation/delivery/claim-delivery";
import { EMAIL_SEND_TIMEOUT_MS } from "../../apps/api/src/automation/delivery/deliver-email";
import { pruneDeliveries } from "../../apps/api/src/automation/delivery/prune-deliveries";
import { sendDelivery } from "../../apps/api/src/automation/delivery/send-delivery";
import { rotateAutomationWebhookSecret } from "../../apps/api/src/automation/delivery/webhook-secret";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn() }));
vi.mock("@kaneo/email", async (original) => ({
  ...(await original<typeof import("@kaneo/email")>()),
  isSmtpConfigured: () => true,
  sendNotificationEmail: sendMail,
}));

beforeEach(async () => {
  await resetTestDatabase();
  sendMail.mockReset();
  sendMail.mockResolvedValue({ success: true });
});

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
    expect(await sendDelivery("http")).toBe(true);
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

async function insertAutomation(projectId: string, enabled = true) {
  const [row] = await db
    .insert(schema.automationTable)
    .values({
      projectId,
      name: "Rule",
      kind: "manual_card",
      trigger: { kind: "manual_card" },
      actions: [{ type: "unassign" }],
      enabled,
    })
    .returning();
  if (!row) throw new Error("automation not inserted");
  return row;
}

async function queue(
  automationId: string,
  kind: "email" | "channel" | "webhook",
  payload: unknown,
) {
  const [row] = await db
    .insert(schema.automationDeliveryTable)
    .values({ automationId, kind, payload })
    .returning();
  if (!row) throw new Error("delivery not inserted");
  return row;
}

const deliveryRow = (id: string) =>
  db.query.automationDeliveryTable.findFirst({
    where: eq(schema.automationDeliveryTable.id, id),
  });

function emailPayload(userId: string, workspaceId: string, projectId: string) {
  return {
    userId,
    workspaceId,
    projectId,
    subject: "Done",
    body: "Done",
    taskTitle: "Task",
    taskUrl: "http://kaneo.test/task",
  };
}

describe("delivery queue", () => {
  it("lets only one of two concurrent claims take a delivery", async () => {
    const { project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const automation = await insertAutomation(project.id);
    await queue(automation.id, "webhook", { url: "https://x.test", body: {} });
    const claims = await Promise.all([
      claimDelivery("http"),
      claimDelivery("http"),
    ]);
    expect(claims.filter((claim) => claim && !claim.skipped)).toHaveLength(1);
  });

  it("ignores a stale worker's result after its lease expired", async () => {
    const { owner, project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const automation = await insertAutomation(project.id);
    const row = await queue(
      automation.id,
      "email",
      emailPayload(owner.user.id, owner.workspace.id, project.id),
    );
    let reclaimed: Awaited<ReturnType<typeof claimDelivery>> = null;
    sendMail.mockImplementation(async () => {
      // The lease runs out mid-send and another instance claims the row.
      await db
        .update(schema.automationDeliveryTable)
        .set({ nextAttemptAt: new Date(0) })
        .where(eq(schema.automationDeliveryTable.id, row.id));
      reclaimed = await claimDelivery("email");
      return { success: true };
    });
    await sendDelivery("email");
    expect(reclaimed).toMatchObject({ skipped: false });
    // The first worker's outcome did not overwrite the newer attempt.
    expect(await deliveryRow(row.id)).toMatchObject({
      state: "pending",
      attempts: 2,
    });
    // In practice a send is abandoned long before the one-minute lease ends.
    expect(EMAIL_SEND_TIMEOUT_MS).toBeLessThan(30_000);
  });

  it("emails each recipient once when one of them is rejected", async () => {
    const { owner, project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const second = await addWorkspaceMember(owner.workspace.id, "admin");
    if (!second) throw new Error("member fixture");
    const automation = await insertAutomation(project.id);
    const first = await queue(
      automation.id,
      "email",
      emailPayload(owner.user.id, owner.workspace.id, project.id),
    );
    const rejected = await queue(
      automation.id,
      "email",
      emailPayload(second.id, owner.workspace.id, project.id),
    );
    sendMail.mockResolvedValueOnce({ success: true }).mockRejectedValueOnce(
      Object.assign(new Error("no"), {
        code: "EENVELOPE",
        responseCode: 550,
      }),
    );
    while (await sendDelivery("email"));
    expect(sendMail).toHaveBeenCalledTimes(2);
    expect(await deliveryRow(first.id)).toMatchObject({ state: "succeeded" });
    expect(await deliveryRow(rejected.id)).toMatchObject({
      state: "failed",
      errorCode: "smtp_rejected",
      attempts: 1,
    });
  });

  it("fails what a disabled rule queued without sending it", async () => {
    const { owner, project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const automation = await insertAutomation(project.id, false);
    const row = await queue(
      automation.id,
      "email",
      emailPayload(owner.user.id, owner.workspace.id, project.id),
    );
    expect(await sendDelivery("email")).toBe(true);
    expect(sendMail).not.toHaveBeenCalled();
    expect(await deliveryRow(row.id)).toMatchObject({
      state: "failed",
      errorCode: "disabled",
    });
  });

  it("keeps the newest 20 finished deliveries per automation", async () => {
    const { project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const automation = await insertAutomation(project.id);
    await db.insert(schema.automationDeliveryTable).values(
      Array.from({ length: 25 }, (_, i) => ({
        automationId: automation.id,
        kind: "webhook" as const,
        payload: {},
        state: "succeeded" as const,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
      })),
    );
    await pruneDeliveries(automation.id);
    const rows = await db.query.automationDeliveryTable.findMany({
      where: eq(schema.automationDeliveryTable.automationId, automation.id),
    });
    expect(rows).toHaveLength(20);
  });

  it("refuses a chat integration from another project at delivery", async () => {
    const { owner, project } = await ownerProject();
    if (!project) throw new Error("project fixture");
    const other = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    if (!other.project) throw new Error("project fixture");
    const [integration] = await db
      .insert(schema.integrationTable)
      .values({
        projectId: other.project.id,
        type: "slack",
        config: JSON.stringify({
          webhookUrl: "https://hooks.slack.com/services/A/B/C",
        }),
      })
      .returning();
    const automation = await insertAutomation(project.id);
    const row = await queue(automation.id, "channel", {
      integrationId: integration?.id,
      integrationType: "slack",
      text: "hi",
    });
    await sendDelivery("http");
    expect(await deliveryRow(row.id)).toMatchObject({
      state: "failed",
      errorCode: "integration_missing",
    });
  });
});
