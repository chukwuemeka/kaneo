import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { resolveTargetStatus } from "../../apps/api/src/plugins/github/utils/resolve-column";
import moveProject from "../../apps/api/src/project/controllers/move-project";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { addWorkspaceMember } from "./helpers/project-access/add-workspace-member";
import { projectAccessApi } from "./helpers/project-access/project-access-api";
import { restrictToProjects } from "./helpers/project-access/restrict-to-projects";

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

async function insertAutomation(
  values: Partial<typeof schema.automationTable.$inferInsert> & {
    projectId: string;
  },
) {
  const [row] = await db
    .insert(schema.automationTable)
    .values({
      name: "Rule",
      kind: "manual_card",
      trigger: { kind: "manual_card" },
      actions: [{ type: "unassign" }],
      ...values,
    })
    .returning();
  if (!row) throw new Error("automation not inserted");
  return row;
}

async function enabledOf(id: string) {
  const row = await db.query.automationTable.findFirst({
    where: eq(schema.automationTable.id, id),
  });
  return row?.enabled;
}

function linkedTaskAction(targetProjectId: string) {
  return {
    type: "create_linked_task",
    titleTemplate: "Follow up",
    relationType: "related",
    targetProjectId,
  };
}

describe("restricted members", () => {
  it("cannot target a project they cannot see", async () => {
    const { owner, project } = await ownerProject();
    const hidden = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    const admin = await addWorkspaceMember(owner.workspace.id, "admin");
    await restrictToProjects(owner.workspace.id, admin.id, [project.id]);
    mockAuthenticatedSession(admin);

    const denied = await api(`/automation/project/${project.id}`, {
      method: "POST",
      body: {
        name: "Link",
        trigger: { kind: "manual_card" },
        actions: [linkedTaskAction(hidden.project.id)],
      },
    });
    expect(denied.status).toBe(400);

    const allowed = await api(`/automation/project/${project.id}`, {
      method: "POST",
      body: {
        name: "Link",
        trigger: { kind: "manual_card" },
        actions: [linkedTaskAction(project.id)],
      },
    });
    expect(allowed.status).toBe(200);
  });
});

describe("project moves", () => {
  it("disables automations holding the old workspace's IDs", async () => {
    const { owner, project, columns } = await ownerProject();
    const target = await createWorkspaceMember({ role: "owner" });
    await db.insert(schema.workspaceUserTable).values({
      workspaceId: target.workspace.id,
      userId: owner.user.id,
      role: "owner",
      joinedAt: new Date(),
    });
    const [label] = await db
      .insert(schema.labelTable)
      .values({ name: "Old", color: "#000", workspaceId: owner.workspace.id })
      .returning();
    const labelled = await insertAutomation({
      projectId: project.id,
      actions: [{ type: "add_label", labelId: label?.id ?? "" }],
    });
    const columnOnly = await insertAutomation({
      projectId: project.id,
      actions: [{ type: "move_to_column", columnId: columns.done.id }],
    });

    await moveProject(
      project.id,
      owner.workspace.id,
      target.workspace.id,
      owner.user.id,
    );

    expect(await enabledOf(labelled.id)).toBe(false);
    expect(await enabledOf(columnOnly.id)).toBe(true);

    // Re-enabling revalidates, so the stale label blocks it.
    mockAuthenticatedSession(owner.user);
    const reenable = await api(`/automation/${labelled.id}/enabled`, {
      method: "PUT",
      body: { enabled: true },
    });
    expect(reenable.status).toBe(400);
  });
});

describe("column deletion", () => {
  it("skips rules targeting a deleted column and disables them", async () => {
    const { project, columns } = await ownerProject();
    const [spare] = await db
      .insert(schema.columnTable)
      .values({
        projectId: project.id,
        name: "Spare",
        slug: "spare",
        position: 9,
      })
      .returning();
    const integration = (columnId: string, position: number) =>
      insertAutomation({
        projectId: project.id,
        kind: "event",
        position,
        trigger: {
          kind: "event",
          event: "integration",
          integrationType: "github",
          eventType: "pr_merged",
        },
        actions: [{ type: "move_to_column", columnId }],
      });
    const stale = await integration(spare?.id ?? "", 0);
    await integration(columns.inReview.id, 1);

    const response = await api(`/column/${spare?.id}`, { method: "DELETE" });
    expect(response.status).toBe(200);

    expect(await enabledOf(stale.id)).toBe(false);
    // Even if re-enabled directly, the deleted column is skipped.
    await db
      .update(schema.automationTable)
      .set({ enabled: true })
      .where(eq(schema.automationTable.id, stale.id));
    expect(await resolveTargetStatus(project.id, "pr_merged", "to-do")).toBe(
      columns.inReview.slug,
    );
  });
});

describe("integration triggers", () => {
  const trigger = {
    kind: "event",
    event: "integration",
    integrationType: "github",
    eventType: "pr_merged",
  };

  it("require the provider to be connected", async () => {
    const { project, columns } = await ownerProject();
    const body = {
      name: "Merged",
      trigger,
      actions: [{ type: "move_to_column", columnId: columns.done.id }],
    };

    const unconnected = await api(`/automation/project/${project.id}`, {
      method: "POST",
      body,
    });
    expect(unconnected.status).toBe(400);

    await db.insert(schema.integrationTable).values({
      projectId: project.id,
      type: "github",
      isActive: true,
      config: "{}",
    });
    const connected = await api(`/automation/project/${project.id}`, {
      method: "POST",
      body,
    });
    expect(connected.status).toBe(200);
  });

  it("reject conditions and non-move actions until WS-4", async () => {
    const { project, columns } = await ownerProject();
    await db.insert(schema.integrationTable).values({
      projectId: project.id,
      type: "github",
      isActive: true,
      config: "{}",
    });

    for (const extra of [
      {
        conditions: [{ type: "is_unassigned" }],
        actions: [{ type: "move_to_column", columnId: columns.done.id }],
      },
      { actions: [{ type: "unassign" }] },
    ]) {
      const response = await api(`/automation/project/${project.id}`, {
        method: "POST",
        body: { name: "Merged", trigger, ...extra },
      });
      expect(response.status, JSON.stringify(extra)).toBe(400);
    }
  });
});

describe("workflow rule shim", () => {
  it("exposes enabled and re-enables a rule on save", async () => {
    const { project, columns } = await ownerProject();
    const rule = await insertAutomation({
      projectId: project.id,
      kind: "event",
      enabled: false,
      trigger: {
        kind: "event",
        event: "integration",
        integrationType: "github",
        eventType: "pr_merged",
      },
      actions: [{ type: "move_to_column", columnId: columns.done.id }],
    });

    const list = (await (await api(`/workflow-rule/${project.id}`)).json()) as {
      id: string;
      enabled: boolean;
    }[];
    expect(list).toEqual([
      expect.objectContaining({ id: rule.id, enabled: false }),
    ]);

    const put = await api(`/workflow-rule/${project.id}`, {
      method: "PUT",
      body: {
        integrationType: "github",
        eventType: "pr_merged",
        columnId: columns.inReview.id,
      },
    });
    expect(put.status).toBe(200);
    expect(await enabledOf(rule.id)).toBe(true);
  });
});
