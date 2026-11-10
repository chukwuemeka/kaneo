import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { migrateWorkflowRules } from "../../apps/api/src/migrations/workflow-rule-migration";
import { resolveTargetStatus } from "../../apps/api/src/plugins/github/utils/resolve-column";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

beforeEach(resetTestDatabase);

async function projectWithRules() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const fixture = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  const rules = await db
    .insert(schema.workflowRuleTable)
    .values([
      {
        projectId: fixture.project.id,
        integrationType: "github",
        eventType: "pr_merged",
        columnId: fixture.columns.done.id,
      },
      {
        projectId: fixture.project.id,
        integrationType: "gitea",
        eventType: "pr_opened",
        columnId: fixture.columns.inReview.id,
      },
    ])
    .returning();
  return { owner, ...fixture, rules };
}

function automationsOf(projectId: string) {
  return db
    .select()
    .from(schema.automationTable)
    .where(eq(schema.automationTable.projectId, projectId))
    .orderBy(schema.automationTable.position);
}

describe("workflow rule migration", () => {
  it("converts existing rules into integration automations once", async () => {
    const { project, columns, rules } = await projectWithRules();

    await migrateWorkflowRules();
    await migrateWorkflowRules();

    const automations = await automationsOf(project.id);
    expect(automations).toHaveLength(2);
    const merged = automations.find((a) => a.id === rules[0]?.id);
    expect(merged).toMatchObject({
      name: "Pull request merged (GitHub) → Done",
      kind: "event",
      enabled: true,
      trigger: {
        kind: "event",
        event: "integration",
        integrationType: "github",
        eventType: "pr_merged",
      },
      conditions: [],
      actions: [{ type: "move_to_column", columnId: columns.done.id }],
    });
    expect(automations.map((a) => a.position)).toEqual([0, 1]);
  });

  it("does not recreate a migrated rule the user deleted", async () => {
    const { project, rules } = await projectWithRules();
    await migrateWorkflowRules();
    await db
      .delete(schema.automationTable)
      .where(eq(schema.automationTable.id, rules[0]?.id ?? ""));

    await migrateWorkflowRules();

    expect(await automationsOf(project.id)).toHaveLength(1);
  });

  it("picks up rules added after an earlier run", async () => {
    const { project, columns } = await projectWithRules();
    await migrateWorkflowRules();
    await db.insert(schema.workflowRuleTable).values({
      projectId: project.id,
      integrationType: "github",
      eventType: "issue_closed",
      columnId: columns.done.id,
    });

    await migrateWorkflowRules();

    expect(await automationsOf(project.id)).toHaveLength(3);
  });

  it("keeps integration events moving tasks through the migrated rule", async () => {
    const { project, columns, rules } = await projectWithRules();
    await migrateWorkflowRules();

    expect(await resolveTargetStatus(project.id, "pr_merged", "to-do")).toBe(
      columns.done.slug,
    );

    await db
      .update(schema.automationTable)
      .set({ enabled: false })
      .where(eq(schema.automationTable.id, rules[0]?.id ?? ""));
    expect(await resolveTargetStatus(project.id, "pr_merged", "to-do")).toBe(
      "to-do",
    );
  });
});

describe("workflow rule shim routes", () => {
  it("reads, retargets and deletes migrated rules by their old ids", async () => {
    const { owner, project, columns, rules } = await projectWithRules();
    await migrateWorkflowRules();
    mockAuthenticatedSession(owner.user);
    const api = projectAccessApi();

    const list = (await (await api(`/workflow-rule/${project.id}`)).json()) as {
      id: string;
      columnSlug: string;
      eventType: string;
    }[];
    expect(list).toHaveLength(2);
    expect(list.find((r) => r.id === rules[0]?.id)).toMatchObject({
      eventType: "pr_merged",
      columnSlug: columns.done.slug,
    });

    const put = await api(`/workflow-rule/${project.id}`, {
      method: "PUT",
      body: {
        integrationType: "github",
        eventType: "pr_merged",
        columnId: columns.inProgress.id,
      },
    });
    expect(put.status).toBe(200);
    expect(((await put.json()) as { id: string }).id).toBe(rules[0]?.id);
    expect(await resolveTargetStatus(project.id, "pr_merged", "to-do")).toBe(
      columns.inProgress.slug,
    );

    const created = await api(`/workflow-rule/${project.id}`, {
      method: "PUT",
      body: {
        integrationType: "github",
        eventType: "issue_closed",
        columnId: columns.done.id,
      },
    });
    expect(created.status).toBe(200);
    expect(await automationsOf(project.id)).toHaveLength(3);

    const removed = await api(`/workflow-rule/${rules[1]?.id}`, {
      method: "DELETE",
    });
    expect(removed.status).toBe(200);
    expect(await automationsOf(project.id)).toHaveLength(2);
  });

  it("does not expose non-integration automations as workflow rules", async () => {
    const owner = await createWorkspaceMember({ role: "owner" });
    const { project } = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    const [button] = await db
      .insert(schema.automationTable)
      .values({
        projectId: project.id,
        name: "Ship it",
        kind: "manual_card",
        trigger: { kind: "manual_card" },
        actions: [{ type: "unassign" }],
      })
      .returning();
    mockAuthenticatedSession(owner.user);
    const api = projectAccessApi();

    expect(await (await api(`/workflow-rule/${project.id}`)).json()).toEqual(
      [],
    );
    expect(
      (await api(`/workflow-rule/${button.id}`, { method: "DELETE" })).status,
    ).toBe(404);
  });
});
