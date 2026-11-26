import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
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

type Automation = {
  id: string;
  name: string;
  kind: string;
  enabled: boolean;
  position: number;
  actions: unknown[];
};

async function ownerProject() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const fixture = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  mockAuthenticatedSession(owner.user);
  return { owner, ...fixture };
}

const api = (path: string, init?: { method?: string; body?: unknown }) =>
  projectAccessApi()(`/automation${path}`, init);

function createBody(actions: unknown[], trigger?: unknown) {
  return {
    name: "Ship it",
    trigger: trigger ?? { kind: "manual_card" },
    actions,
  };
}

async function storedAutomations(projectId: string) {
  return db
    .select()
    .from(schema.automationTable)
    .where(eq(schema.automationTable.projectId, projectId));
}

describe("automation CRUD", () => {
  it("creates, lists, updates, toggles, reorders and deletes", async () => {
    const { project, columns } = await ownerProject();
    const base = `/project/${project.id}`;

    const first = await api(base, {
      method: "POST",
      body: {
        name: "Unassign when done",
        trigger: {
          kind: "event",
          event: "task.moved",
          toColumnId: columns.done.id,
        },
        actions: [{ type: "unassign" }],
      },
    });
    expect(first.status).toBe(200);
    const rule = (await first.json()) as Automation;
    expect(rule).toMatchObject({ kind: "event", enabled: true, position: 0 });

    const second = (await (
      await api(base, {
        method: "POST",
        body: createBody([
          { type: "move_to_column", columnId: columns.done.id },
        ]),
      })
    ).json()) as Automation;
    expect(second).toMatchObject({ kind: "manual_card", position: 1 });

    const cards = (await (
      await api(`${base}?kind=manual_card`)
    ).json()) as Automation[];
    expect(cards.map((a) => a.id)).toEqual([second.id]);

    const renamed = await api(`/${rule.id}`, {
      method: "PUT",
      body: { name: "Renamed" },
    });
    expect(((await renamed.json()) as Automation).name).toBe("Renamed");

    const disabled = await api(`/${rule.id}/enabled`, {
      method: "PUT",
      body: { enabled: false },
    });
    expect(((await disabled.json()) as Automation).enabled).toBe(false);

    const reordered = await api(`${base}/reorder`, {
      method: "PUT",
      body: {
        automations: [
          { id: rule.id, position: 1 },
          { id: second.id, position: 0 },
        ],
      },
    });
    expect(((await reordered.json()) as Automation[]).map((a) => a.id)).toEqual(
      [second.id, rule.id],
    );

    expect((await api(`/${second.id}`)).status).toBe(200);
    expect((await api(`/${second.id}`, { method: "DELETE" })).status).toBe(200);
    expect((await api(`/${second.id}`)).status).toBe(404);
    expect(await storedAutomations(project.id)).toHaveLength(1);
  });

  it("rejects actions not available for the trigger kind", async () => {
    const { project } = await ownerProject();
    const response = await api(`/project/${project.id}`, {
      method: "POST",
      body: createBody([{ type: "sort_column", by: "due_date" }]),
    });
    expect(response.status).toBe(400);
    expect(await storedAutomations(project.id)).toHaveLength(0);
  });

  it("revalidates the merged definition when only the trigger changes", async () => {
    const { project } = await ownerProject();
    const board = (await (
      await api(`/project/${project.id}`, {
        method: "POST",
        body: createBody([{ type: "sort_column", by: "due_date" }], {
          kind: "manual_board",
        }),
      })
    ).json()) as Automation;

    const response = await api(`/${board.id}`, {
      method: "PUT",
      body: { trigger: { kind: "manual_card" } },
    });
    expect(response.status).toBe(400);
  });

  it("lets a viewer read but not write", async () => {
    const { owner, project } = await ownerProject();
    const created = (await (
      await api(`/project/${project.id}`, {
        method: "POST",
        body: createBody([{ type: "unassign" }]),
      })
    ).json()) as Automation;

    const viewer = await createWorkspaceMember({ role: "viewer" });
    await db
      .update(schema.workspaceUserTable)
      .set({ workspaceId: owner.workspace.id })
      .where(eq(schema.workspaceUserTable.userId, viewer.user.id));
    mockAuthenticatedSession(viewer.user);

    expect((await api(`/project/${project.id}`)).status).toBe(200);
    expect((await api(`/project/${project.id}/runs`)).status).toBe(200);
    expect(
      (
        await api(`/project/${project.id}`, {
          method: "POST",
          body: createBody([{ type: "unassign" }]),
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await api(`/${created.id}/enabled`, {
          method: "PUT",
          body: { enabled: false },
        })
      ).status,
    ).toBe(403);
    expect((await api(`/${created.id}`, { method: "DELETE" })).status).toBe(
      403,
    );
  });
});

describe("automation workspace boundaries", () => {
  async function foreignWorkspace() {
    const other = await createWorkspaceMember({ role: "owner" });
    const fixture = await createProjectFixture({
      workspaceId: other.workspace.id,
    });
    const [label] = await db
      .insert(schema.labelTable)
      .values({
        name: "Foreign",
        color: "#fff",
        workspaceId: other.workspace.id,
      })
      .returning();
    const [field] = await db
      .insert(schema.customFieldDefinitionTable)
      .values({ projectId: fixture.project.id, name: "Points", type: "number" })
      .returning();
    return { other, ...fixture, label, field };
  }

  it("rejects IDs from another workspace in every reference slot", async () => {
    const foreign = await foreignWorkspace();
    const { project } = await ownerProject();

    const cases: { actions: unknown[]; conditions?: unknown[] }[] = [
      {
        actions: [
          { type: "move_to_column", columnId: foreign.columns.done.id },
        ],
      },
      { actions: [{ type: "add_label", labelId: foreign.label.id }] },
      {
        actions: [
          { type: "set_custom_field", fieldId: foreign.field.id, value: "3" },
        ],
      },
      {
        actions: [
          {
            type: "set_assignee",
            assignee: { kind: "user", userId: foreign.other.user.id },
          },
        ],
      },
      {
        actions: [
          {
            type: "create_linked_task",
            titleTemplate: "Follow up",
            relationType: "related",
            targetProjectId: foreign.project.id,
          },
        ],
      },
      {
        actions: [{ type: "unassign" }],
        conditions: [
          { type: "column_is", columnIds: [foreign.columns.todo.id] },
        ],
      },
    ];

    for (const body of cases) {
      const response = await api(`/project/${project.id}`, {
        method: "POST",
        body: { ...createBody(body.actions), conditions: body.conditions },
      });
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
    expect(await storedAutomations(project.id)).toHaveLength(0);
  });

  it("rejects a column from another project in the same workspace", async () => {
    const { owner, project } = await ownerProject();
    const sibling = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    const response = await api(`/project/${project.id}`, {
      method: "POST",
      body: createBody([
        { type: "move_to_column", columnId: sibling.columns.done.id },
      ]),
    });
    expect(response.status).toBe(400);
  });

  it("rejects a foreign ID added on update", async () => {
    const foreign = await foreignWorkspace();
    const { project } = await ownerProject();
    const created = (await (
      await api(`/project/${project.id}`, {
        method: "POST",
        body: createBody([{ type: "unassign" }]),
      })
    ).json()) as Automation;

    const response = await api(`/${created.id}`, {
      method: "PUT",
      body: {
        actions: [
          { type: "move_to_column", columnId: foreign.columns.done.id },
        ],
      },
    });
    expect(response.status).toBe(400);
  });

  describe("task.project_changed", () => {
    const save = (
      projectId: string,
      trigger: Record<string, unknown>,
      actions: unknown[] = [{ type: "add_comment", template: "Moved" }],
    ) =>
      api(`/project/${projectId}`, {
        method: "POST",
        body: {
          ...createBody(actions),
          trigger: { kind: "event", event: "task.project_changed", ...trigger },
        },
      });

    it("rejects an other project from another workspace", async () => {
      const foreign = await foreignWorkspace();
      const { project } = await ownerProject();
      const response = await save(project.id, {
        direction: "arrived",
        otherProjectId: foreign.project.id,
      });
      expect(response.status).toBe(400);
    });

    it("rejects the rule's own project as the other project", async () => {
      const { project } = await ownerProject();
      const response = await save(project.id, {
        direction: "arrived",
        otherProjectId: project.id,
      });
      expect(response.status).toBe(400);
      expect(await response.text()).toContain(
        "A task can't move between a project and itself.",
      );
    });

    it("rejects a left rule that moves the task", async () => {
      const { project } = await ownerProject();
      const response = await save(project.id, { direction: "left" }, [
        { type: "move_to_column", columnId: "any" },
      ]);
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("has left the project");
    });

    it("accepts a sibling project as the other project", async () => {
      const { owner, project } = await ownerProject();
      const sibling = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      const response = await save(project.id, {
        direction: "left",
        otherProjectId: sibling.project.id,
      });
      expect(response.status).toBe(200);
    });
  });

  describe("move_to_project", () => {
    const save = (projectId: string, action: Record<string, unknown>) =>
      api(`/project/${projectId}`, {
        method: "POST",
        body: createBody([{ type: "move_to_project", ...action }]),
      });

    it("accepts a sibling project, with and without its column", async () => {
      const { owner, project } = await ownerProject();
      const target = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      expect(
        (await save(project.id, { targetProjectId: target.project.id })).status,
      ).toBe(200);
      expect(
        (
          await save(project.id, {
            targetProjectId: target.project.id,
            targetColumnId: target.columns.done.id,
          })
        ).status,
      ).toBe(200);
    });

    it("rejects a target project from another workspace", async () => {
      const foreign = await foreignWorkspace();
      const { project } = await ownerProject();
      const response = await save(project.id, {
        targetProjectId: foreign.project.id,
      });
      expect(response.status).toBe(400);
      expect(await response.text()).toContain(
        "Unknown project for this project",
      );
    });

    it("rejects the rule's own project", async () => {
      const { project } = await ownerProject();
      const response = await save(project.id, { targetProjectId: project.id });
      expect(response.status).toBe(400);
      expect(await response.text()).toContain("move_to_column");
    });

    it("rejects a column of a third project or of the rule's own project", async () => {
      const { owner, project, columns } = await ownerProject();
      const target = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      const third = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      for (const targetColumnId of [third.columns.done.id, columns.done.id]) {
        const response = await save(project.id, {
          targetProjectId: target.project.id,
          targetColumnId,
        });
        expect(response.status).toBe(400);
        expect(await response.text()).toContain(
          `Unknown column for this project: ${targetColumnId}`,
        );
      }
    });

    it("rejects a target project the saving member cannot see", async () => {
      const { owner, project } = await ownerProject();
      const hidden = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      const member = await addWorkspaceMember(owner.workspace.id, "admin");
      const visible = await createProjectFixture({
        workspaceId: owner.workspace.id,
      });
      await restrictToProjects(owner.workspace.id, member.id, [
        project.id,
        visible.project.id,
      ]);
      mockAuthenticatedSession(member);
      const response = await save(project.id, {
        targetProjectId: hidden.project.id,
      });
      expect(response.status).toBe(400);
      expect(await response.text()).toContain(
        "Unknown project for this project",
      );
      // Control: the same member can save a move to a project they can see.
      expect(
        (await save(project.id, { targetProjectId: visible.project.id }))
          .status,
      ).toBe(200);
    });
  });

  it("hides another workspace's automations and runs", async () => {
    const foreign = await foreignWorkspace();
    const [theirs] = await db
      .insert(schema.automationTable)
      .values({
        projectId: foreign.project.id,
        name: "Theirs",
        kind: "manual_card",
        trigger: { kind: "manual_card" },
        actions: [{ type: "unassign" }],
      })
      .returning();
    await db.insert(schema.automationRunTable).values({
      automationId: theirs.id,
      status: "succeeded",
    });
    const { project } = await ownerProject();

    expect([403, 404]).toContain((await api(`/${theirs.id}`)).status);
    expect([403, 404]).toContain(
      (await api(`/${theirs.id}`, { method: "DELETE" })).status,
    );
    expect([403, 404]).toContain(
      (await api(`/project/${foreign.project.id}`)).status,
    );

    const runs = await api(
      `/project/${project.id}/runs?automationId=${theirs.id}`,
    );
    expect(runs.status).toBe(200);
    expect(await runs.json()).toEqual([]);

    const reorder = await api(`/project/${project.id}/reorder`, {
      method: "PUT",
      body: { automations: [{ id: theirs.id, position: 5 }] },
    });
    expect(reorder.status).toBe(400);
  });
});

describe("automation runs", () => {
  it("lists runs newest first with filters", async () => {
    const { project } = await ownerProject();
    const [automation] = await db
      .insert(schema.automationTable)
      .values({
        projectId: project.id,
        name: "Ship it",
        kind: "manual_card",
        trigger: { kind: "manual_card" },
        actions: [{ type: "unassign" }],
      })
      .returning();
    await db.insert(schema.automationRunTable).values([
      {
        automationId: automation.id,
        status: "succeeded",
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
      {
        automationId: automation.id,
        status: "failed",
        error: "boom",
        createdAt: new Date("2026-01-02T00:00:00Z"),
      },
    ]);

    const all = (await (await api(`/project/${project.id}/runs`)).json()) as {
      id: string;
      status: string;
      automationName: string;
    }[];
    expect(all.map((r) => r.status)).toEqual(["failed", "succeeded"]);
    expect(all[0]?.automationName).toBe("Ship it");

    const failed = (await (
      await api(`/project/${project.id}/runs?status=failed`)
    ).json()) as unknown[];
    expect(failed).toHaveLength(1);

    const older = (await (
      await api(`/project/${project.id}/runs?before=${all[0]?.id}`)
    ).json()) as { status: string }[];
    expect(older.map((r) => r.status)).toEqual(["succeeded"]);
  });

  it("pages runs that share a timestamp without gaps or repeats", async () => {
    const { project } = await ownerProject();
    const [automation] = await db
      .insert(schema.automationTable)
      .values({
        projectId: project.id,
        name: "Ship it",
        kind: "manual_card",
        trigger: { kind: "manual_card" },
        actions: [{ type: "unassign" }],
      })
      .returning();
    const createdAt = new Date("2026-01-01T00:00:00Z");
    await db.insert(schema.automationRunTable).values(
      ["a", "b", "c"].map((suffix) => ({
        id: `run-${suffix}`,
        automationId: automation.id,
        status: "succeeded" as const,
        createdAt,
      })),
    );

    const seen: string[] = [];
    let cursor = "";
    for (let page = 0; page < 3; page++) {
      const rows = (await (
        await api(
          `/project/${project.id}/runs?limit=1${cursor ? `&before=${cursor}` : ""}`,
        )
      ).json()) as { id: string }[];
      seen.push(...rows.map((r) => r.id));
      cursor = rows.at(-1)?.id ?? "";
    }
    expect(seen).toEqual(["run-c", "run-b", "run-a"]);

    const unknown = await api(`/project/${project.id}/runs?before=missing`);
    expect(unknown.status).toBe(400);
  });
});
