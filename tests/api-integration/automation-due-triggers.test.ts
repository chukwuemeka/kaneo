import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import "../../apps/api/src/activity";
import updateAutomation from "../../apps/api/src/automation/controllers/update-automation";
import db, { schema } from "../../apps/api/src/database";
import {
  AUTOMATION_DUE_BATCH_LIMIT,
  checkAutomationDueTriggers,
  fireAutomationDueTriggers,
} from "../../apps/api/src/scheduler/automation-due-triggers";
import {
  DUE_TRIGGER_LOOKBACK_MS,
  dueTriggerFireAt,
} from "../../apps/api/src/scheduler/automation-due/due-trigger-window";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const OFFSET = "-1d";
const dueDate = new Date("2026-11-20T00:00:00.000Z");
const fireAt = dueTriggerFireAt(OFFSET, dueDate);
// Saved long before every fire time used here.
const ARMED_AT = new Date("2026-01-01T00:00:00.000Z");

async function seed({
  conditions = [],
  enabled = true,
  offset = OFFSET,
  due = dueDate,
  armedAt = ARMED_AT,
}: {
  conditions?: (typeof schema.automationTable.$inferInsert)["conditions"];
  enabled?: boolean;
  offset?: string;
  due?: Date;
  armedAt?: Date;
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
      dueDate: due,
    })
    .returning();
  const [automation] = await db
    .insert(schema.automationTable)
    .values({
      projectId: project.id,
      name: "Escalate",
      kind: "due_relative",
      enabled,
      trigger: { kind: "due_relative", offset },
      conditions,
      actions: [{ type: "set_priority", priority: "urgent" }],
      createdBy: user.id,
      createdAt: armedAt,
      updatedAt: armedAt,
    })
    .returning();
  if (!task || !automation) throw new Error("Failed to seed");
  return { user, workspace, project, columns, task, automation };
}

async function addTasks(projectId: string, columnId: string, count: number) {
  await db.insert(schema.taskTable).values(
    Array.from({ length: count }, (_, i) => ({
      projectId,
      columnId,
      title: `Task ${i + 2}`,
      status: "to-do",
      number: i + 2,
      dueDate,
    })),
  );
}

async function priorityOf(taskId: string) {
  const task = await db.query.taskTable.findFirst({
    where: eq(schema.taskTable.id, taskId),
  });
  return task?.priority;
}

async function runs(automationId: string) {
  return db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));
}

async function runCount(automationId: string) {
  return (await runs(automationId)).length;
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

  it("re-fires when the rule's offset is edited", async () => {
    const { user, workspace, task, automation } = await seed();
    await fireAutomationDueTriggers(fireAt);
    await db
      .update(schema.taskTable)
      .set({ priority: "low" })
      .where(eq(schema.taskTable.id, task.id));

    await updateAutomation(
      automation.id,
      { workspaceId: workspace.id, userId: user.id },
      { trigger: { kind: "due_relative", offset: "-2d" } },
    );
    // Pretend the edit happened before the new fire time.
    await db
      .update(schema.automationTable)
      .set({ updatedAt: ARMED_AT })
      .where(eq(schema.automationTable.id, automation.id));
    // The new fire time passed a day ago, still inside the lookback.
    const earlier = dueTriggerFireAt("-2d", dueDate);
    const result = await fireAutomationDueTriggers(
      new Date(earlier.getTime() + DUE_TRIGGER_LOOKBACK_MS - 60_000),
    );

    expect(result).toMatchObject({ fired: 1 });
    expect(await priorityOf(task.id)).toBe("urgent");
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

  it("skips archived tasks", async () => {
    const { task } = await seed();
    await db
      .update(schema.taskTable)
      .set({ status: "archived" })
      .where(eq(schema.taskTable.id, task.id));

    expect(await fireAutomationDueTriggers(fireAt)).toMatchObject({
      fired: 0,
    });
    expect(await priorityOf(task.id)).not.toBe("urgent");
  });

  it("fires a late tick within the lookback but not beyond it", async () => {
    const { automation } = await seed();
    expect(
      await fireAutomationDueTriggers(
        new Date(fireAt.getTime() + DUE_TRIGGER_LOOKBACK_MS),
      ),
    ).toMatchObject({ fired: 0 });
    expect(
      await fireAutomationDueTriggers(
        new Date(fireAt.getTime() + DUE_TRIGGER_LOOKBACK_MS - 1),
      ),
    ).toMatchObject({ fired: 1 });
    expect(await runCount(automation.id)).toBe(1);
  });

  it("fires an after (+) offset once the task is overdue", async () => {
    const { task } = await seed({ offset: "+1h" });
    const after = dueTriggerFireAt("+1h", dueDate);
    expect(after.toISOString()).toBe("2026-11-21T01:00:00.000Z");

    expect(
      await fireAutomationDueTriggers(new Date(after.getTime() - 1)),
    ).toMatchObject({ fired: 0 });
    expect(await fireAutomationDueTriggers(after)).toMatchObject({
      fired: 1,
    });
    expect(await priorityOf(task.id)).toBe("urgent");
  });

  it("logs a failed run when the rule's author left the project", async () => {
    const { user, task, automation } = await seed();
    await db
      .delete(schema.workspaceUserTable)
      .where(eq(schema.workspaceUserTable.userId, user.id));

    await fireAutomationDueTriggers(fireAt);

    expect(await priorityOf(task.id)).not.toBe("urgent");
    expect(await runs(automation.id)).toEqual([
      expect.objectContaining({ status: "failed", taskId: task.id }),
    ]);
  });

  it("carries work over the batch limit to the next tick, fairly", async () => {
    const busy = await seed();
    await addTasks(
      busy.project.id,
      busy.columns.todo.id,
      AUTOMATION_DUE_BATCH_LIMIT + 4,
    );
    const quiet = await seed();

    const first = await fireAutomationDueTriggers(fireAt);
    expect(first).toEqual({
      degraded: true,
      fired: AUTOMATION_DUE_BATCH_LIMIT,
    });
    // The busy project did not starve the other project's rule.
    expect(await runCount(quiet.automation.id)).toBe(1);

    const second = await fireAutomationDueTriggers(
      new Date(fireAt.getTime() + 5 * 60_000),
    );
    expect(second).toEqual({ degraded: false, fired: 6 });
    expect(await runCount(busy.automation.id)).toBe(
      AUTOMATION_DUE_BATCH_LIMIT + 5,
    );
  });

  it("does not count claims that ran nothing against the budget", async () => {
    const { project, columns, automation } = await seed({
      conditions: [{ type: "column_is_final", value: true }],
    });
    await addTasks(project.id, columns.todo.id, AUTOMATION_DUE_BATCH_LIMIT + 4);

    expect(await fireAutomationDueTriggers(fireAt)).toEqual({
      degraded: false,
      fired: 0,
    });
    expect(await runCount(automation.id)).toBe(0);
  });

  it("fires a task that starts matching later in the window", async () => {
    const { task, columns } = await seed({
      conditions: [{ type: "column_is_final", value: true }],
    });

    expect(await fireAutomationDueTriggers(fireAt)).toMatchObject({
      fired: 0,
    });
    await db
      .update(schema.taskTable)
      .set({ columnId: columns.done.id, status: "done" })
      .where(eq(schema.taskTable.id, task.id));
    expect(
      await fireAutomationDueTriggers(new Date(fireAt.getTime() + 5 * 60_000)),
    ).toMatchObject({ fired: 1 });
    expect(await priorityOf(task.id)).toBe("urgent");
  });

  it("does not burst through fire times before the rule was saved", async () => {
    const savedAt = new Date(fireAt.getTime() + 60_000);
    const { project, columns, task, automation } = await seed({
      armedAt: savedAt,
    });
    const laterDue = new Date(dueDate.getTime() + 60 * 60_000);
    const [later] = await db
      .insert(schema.taskTable)
      .values({
        projectId: project.id,
        columnId: columns.todo.id,
        title: "Later",
        status: "to-do",
        number: 2,
        dueDate: laterDue,
      })
      .returning();
    if (!later) throw new Error("Failed to seed");

    const result = await fireAutomationDueTriggers(
      dueTriggerFireAt(OFFSET, laterDue),
    );

    expect(result).toMatchObject({ fired: 1 });
    expect(await priorityOf(task.id)).not.toBe("urgent");
    expect(await priorityOf(later.id)).toBe("urgent");
    expect(await runs(automation.id)).toEqual([
      expect.objectContaining({ taskId: later.id }),
    ]);
  });

  it("skips archived projects", async () => {
    const { project, task } = await seed();
    await db
      .update(schema.projectTable)
      .set({ archivedAt: new Date() })
      .where(eq(schema.projectTable.id, project.id));

    expect(await fireAutomationDueTriggers(fireAt)).toMatchObject({
      fired: 0,
    });
    expect(await priorityOf(task.id)).not.toBe("urgent");
  });

  it("runs on a single instance without Redis", async () => {
    expect(process.env.REDIS_URL).toBeFalsy();
    // checkAutomationDueTriggers uses the real clock. "-1d" fires at the
    // stored due date, so a due date a minute ago is in the window.
    const { task } = await seed({ due: new Date(Date.now() - 60_000) });

    expect(await checkAutomationDueTriggers()).toEqual({
      degraded: false,
      fired: 1,
    });
    expect(await priorityOf(task.id)).toBe("urgent");
    const leases = await db.execute(
      sql`select 1 from job_lease where name = ${"automation-due-triggers"}`,
    );
    expect(leases.rowCount ?? 0).toBe(0);
  });
});
