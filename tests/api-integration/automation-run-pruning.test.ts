import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { AUTOMATION_RUNS_KEPT_PER_AUTOMATION } from "../../apps/api/src/scheduler/automation-pruning/retention";
import {
  checkAutomationRunPruning,
  pruneAutomationRuns,
} from "../../apps/api/src/scheduler/automation-run-pruning";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const now = new Date("2026-12-31T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);

async function seed() {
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
    })
    .returning();
  const [automation] = await db
    .insert(schema.automationTable)
    .values({
      projectId: project.id,
      name: "Escalate",
      kind: "due_relative",
      trigger: { kind: "due_relative", offset: "-1d" },
      actions: [{ type: "set_priority", priority: "urgent" }],
      createdBy: user.id,
    })
    .returning();
  if (!task || !automation) throw new Error("Failed to seed");
  return { task, automation };
}

async function addRuns(automationId: string, createdAt: Date[]) {
  await db.insert(schema.automationRunTable).values(
    createdAt.map((at) => ({
      automationId,
      status: "succeeded" as const,
      createdAt: at,
    })),
  );
}

async function runsOf(automationId: string) {
  return db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, automationId));
}

beforeEach(async () => {
  await resetTestDatabase();
});

describe("automation run pruning", () => {
  it("deletes runs older than 30 days and keeps newer ones", async () => {
    const { automation } = await seed();
    await addRuns(automation.id, [daysAgo(31), daysAgo(29), daysAgo(1)]);

    expect(await pruneAutomationRuns(now)).toEqual({
      degraded: false,
      deleted: 1,
    });
    const left = await runsOf(automation.id);
    expect(
      left.map((run) => run.createdAt.getTime()).sort((a, b) => a - b),
    ).toEqual([daysAgo(29).getTime(), daysAgo(1).getTime()]);
  });

  it("keeps only the most recent runs per automation", async () => {
    const { automation } = await seed();
    const other = await seed();
    const extra = 3;
    await addRuns(
      automation.id,
      Array.from(
        { length: AUTOMATION_RUNS_KEPT_PER_AUTOMATION + extra },
        (_, i) => new Date(daysAgo(2).getTime() + i * 1000),
      ),
    );
    await addRuns(other.automation.id, [daysAgo(1)]);

    await pruneAutomationRuns(now);

    const left = await runsOf(automation.id);
    expect(left).toHaveLength(AUTOMATION_RUNS_KEPT_PER_AUTOMATION);
    const oldestKept = Math.min(...left.map((run) => run.createdAt.getTime()));
    expect(oldestKept).toBe(daysAgo(2).getTime() + extra * 1000);
    expect(await runsOf(other.automation.id)).toHaveLength(1);
  });

  it("deletes ledger claims made over 30 days ago, by claim time", async () => {
    const { task, automation } = await seed();
    // A recent claim for an old due date ("+" offsets) must stay.
    await db.insert(schema.automationDueFiredTable).values([
      {
        automationId: automation.id,
        taskId: task.id,
        dueDateValue: daysAgo(60),
        createdAt: daysAgo(31),
      },
      {
        automationId: automation.id,
        taskId: task.id,
        dueDateValue: daysAgo(90),
        createdAt: daysAgo(1),
      },
    ]);

    await pruneAutomationRuns(now);

    const left = await db
      .select()
      .from(schema.automationDueFiredTable)
      .where(eq(schema.automationDueFiredTable.automationId, automation.id));
    expect(left.map((row) => row.dueDateValue)).toEqual([daysAgo(90)]);
  });

  it("runs under the job lease without Redis", async () => {
    expect(process.env.REDIS_URL).toBeFalsy();
    const { automation } = await seed();
    await addRuns(automation.id, [new Date(Date.now() - 40 * DAY)]);

    expect(await checkAutomationRunPruning()).toEqual({
      degraded: false,
      deleted: 1,
    });
  });
});
