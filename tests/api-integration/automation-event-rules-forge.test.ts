import { seedIntegrationMoveRules } from "./helpers/integration-move-rules";
import { eq } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vite-plus/test";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import { handleIssueClosed } from "../../apps/api/src/plugins/github/webhooks/issue-closed";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const m = vi.hoisted(() => ({ integrations: [] as unknown[] }));
vi.mock(
  "../../apps/api/src/plugins/github/services/task-service",
  async (original) => ({
    ...(await original<
      typeof import("../../apps/api/src/plugins/github/services/task-service")
    >()),
    findAllIntegrationsByRepo: async () => m.integrations,
  }),
);
vi.mock("../../apps/api/src/plugins/github/utils/github-app", () => ({
  getVerifiedInstallationOctokit: async () => ({
    rest: { issues: { get: async () => ({ data: { state: "closed" } }) } },
  }),
}));

registerAutomationSubscriber();
beforeEach(resetTestDatabase);

it("runs column-filtered rules when a forge event moves a task", async () => {
  const { user, workspace } = await createWorkspaceMember({ role: "owner" });
  const { project, columns } = await createProjectFixture({
    workspaceId: workspace.id,
  });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      number: 1,
      title: "card",
      status: columns.todo.slug,
      columnId: columns.todo.id,
    })
    .returning();
  const [integration] = await db
    .insert(schema.integrationTable)
    .values({
      projectId: project.id,
      type: "github",
      config: JSON.stringify({
        repositoryOwner: "owner",
        repositoryName: "repo",
      }),
    })
    .returning();
  if (!task || !integration) throw new Error("Failed to seed");
  m.integrations = [integration];
  await db.insert(schema.externalLinkTable).values({
    taskId: task.id,
    integrationId: integration.id,
    resourceType: "issue",
    externalId: "1",
    url: "https://github.com/owner/repo/issues/1",
    metadata: JSON.stringify({ createdFrom: "github", state: "open" }),
  });
  const [rule] = await db
    .insert(schema.automationTable)
    .values({
      projectId: project.id,
      name: "Done from GitHub",
      kind: "event",
      trigger: {
        kind: "event",
        event: "task.moved",
        fromColumnId: columns.todo.id,
        toColumnId: columns.done.id,
      },
      actions: [{ type: "set_priority", priority: "high" }],
      createdBy: user.id,
    })
    .returning();
  if (!rule) throw new Error("Failed to save rule");
  // Without a rule, a forge close leaves the task where it is.
  await seedIntegrationMoveRules({
    projectId: project.id,
    integrationType: "github",
    eventType: "issue_closed",
    columnId: columns.done.id,
  });

  await handleIssueClosed({
    action: "closed",
    issue: {
      number: 1,
      title: "card",
      html_url: "https://github.com/owner/repo/issues/1",
      state: "closed",
      updated_at: "2026-11-11T00:00:01Z",
    },
    repository: {
      id: 20,
      name: "repo",
      owner: { login: "owner" },
      full_name: "owner/repo",
    },
  });
  await drainAutomationRuns();

  const runs = await db
    .select()
    .from(schema.automationRunTable)
    .where(eq(schema.automationRunTable.automationId, rule.id));
  expect(runs.map((run) => run.status)).toEqual(["succeeded"]);
});
