import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import "../../apps/api/src/activity";
import db, { schema } from "../../apps/api/src/database";
import {
  checkAutomationDueTriggers,
  fireAutomationDueTriggers,
} from "../../apps/api/src/scheduler/automation-due-triggers";
import { dueTriggerFireAt } from "../../apps/api/src/scheduler/automation-due/due-trigger-window";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const OFFSET = "-1d";
const dueDate = new Date("2026-11-20T00:00:00.000Z");
const fireAt = dueTriggerFireAt(OFFSET, dueDate);

async function seed({
  conditions = [],
  enabled = true,
}: {
  conditions?: (typeof schema.automationTable.$inferInsert)["conditions"];
  enabled?: boolean;
} = {}) {
  const { user, workspace } = await createWorkspaceMember({ role: "admin" });
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  if (!project) throw new Error("Failed to seed project");
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      title: "Ship it",
      status: "to-do",
      columnId: columns.todo.id,
      number: 1,
      dueDate,
    })
    .returning();
  const [automation] = await db
    .insert(schema.automationTable)
    .values({
      projectId: project.id,
      name: "Escalate",
      kind: "due_relative",
      enabled,
      trigger: { kind: "due_relative", offset: OFFSET },
      conditions,
      actions: [{ type: "set_priority", priority: "urgent" }],
      createdBy: user.id,
    })
    .returning();
  if (!task || !automation) throw new Error("Failed to seed");
  return { workspace, columns, task, automation };
}

async function priorityOf(taskId: string) {
  const task = await db.query.taskTable.findFirst({
    where: eq(schema.taskTable.id, taskId),
  });
  return task?.priority;
}

async function runCount(automationId: string) {
  const runs = await db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));
  return runs.length;
}

beforeEach(async () => {
  await resetTestDatabase();
});

describe("automation due triggers", () => {
  it("fires once per due date, across overlapping ticks", async () => {
    const { task, automation } = await seed();

    expect(
      await fireAutomationDueTriggers(new Date(fireAt.getTime() - 1)),
    ).toMatchObject({ fired: 0 });
    const [first, second] = await Promise.all([
      fireAutomationDueTriggers(fireAt),
      fireAutomationDueTriggers(fireAt),
    ]);
    expect((first?.fired ?? 0) + (second?.fired ?? 0)).toBe(1);
    await fireAutomationDueTriggers(new Date(fireAt.getTime() + 60_000));

    expect(await priorityOf(task.id)).toBe("urgent");
    expect(await runCount(automation.id)).toBe(1);
  });

  it("re-arms when the due date changes", async () => {
    const { task, automation } = await seed();
    await fireAutomationDueTriggers(fireAt);

    const newDue = new Date("2026-11-25T00:00:00.000Z");
    await db
      .update(schema.taskTable)
      .set({ dueDate: newDue, priority: "low" })
      .where(eq(schema.taskTable.id, task.id));
    const result = await fireAutomationDueTriggers(
      dueTriggerFireAt(OFFSET, newDue),
    );

    expect(result).toMatchObject({ fired: 1, degraded: false });
    expect(await priorityOf(task.id)).toBe("urgent");
    expect(await runCount(automation.id)).toBe(2);
  });

  it("respects conditions such as a final column", async () => {
    const { task, columns } = await seed({
      conditions: [{ type: "column_is_final", value: false }],
    });
    await db
      .update(schema.taskTable)
      .set({ columnId: columns.done.id, status: "done" })
      .where(eq(schema.taskTable.id, task.id));

    await fireAutomationDueTriggers(fireAt);

    expect(await priorityOf(task.id)).not.toBe("urgent");
  });

  it("skips disabled rules", async () => {
    const { task, automation } = await seed({ enabled: false });
    expect(await fireAutomationDueTriggers(fireAt)).toMatchObject({
      fired: 0,
    });
    expect(await priorityOf(task.id)).not.toBe("urgent");
    expect(await runCount(automation.id)).toBe(0);
  });

  it("skips archived workspaces", async () => {
    const { task, workspace } = await seed();
    await db
      .update(schema.workspaceTable)
      .set({ archivedAt: new Date() })
      .where(eq(schema.workspaceTable.id, workspace.id));

    expect(await fireAutomationDueTriggers(fireAt)).toMatchObject({
      fired: 0,
    });
    expect(await priorityOf(task.id)).not.toBe("urgent");
  });

  it("runs on a single instance without Redis", async () => {
    expect(process.env.REDIS_URL).toBeFalsy();
    await seed();
    const result = await checkAutomationDueTriggers();
    // The real clock is used here; the lease must be claimed and released.
    expect(result.degraded).toBe(false);
    const leases = await db.execute(
      sql`select 1 from job_lease where name = ${"automation-due-triggers"}`,
    );
    expect(leases.rowCount ?? 0).toBe(0);
  });
});
