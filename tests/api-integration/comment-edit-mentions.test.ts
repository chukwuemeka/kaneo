import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vite-plus/test";
import createComment from "../../apps/api/src/activity/controllers/create-comment";
import updateComment from "../../apps/api/src/activity/controllers/update-comment";
import {
  drainAutomationRuns,
  registerAutomationSubscriber,
} from "../../apps/api/src/automation/subscribe";
import db, { schema } from "../../apps/api/src/database";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

registerAutomationSubscriber();

beforeEach(resetTestDatabase);

const mention = (id: string) =>
  `<span data-type="kaneo-mention" data-id="${id}"></span>`;

async function seed() {
  const owner = await createWorkspaceMember({ role: "owner" });
  const join = async () => {
    const member = await createWorkspaceMember();
    await db.insert(schema.workspaceUserTable).values({
      workspaceId: owner.workspace.id,
      userId: member.user.id,
      role: "member",
      joinedAt: new Date(),
    });
    return member.user;
  };
  const [author, first, second] = [await join(), await join(), await join()];
  const outsider = (await createWorkspaceMember()).user;
  const { project, columns } = await createProjectFixture({
    workspaceId: owner.workspace.id,
  });
  const [task] = await db
    .insert(schema.taskTable)
    .values({
      projectId: project.id,
      title: "Ship it",
      status: columns.todo.slug,
      columnId: columns.todo.id,
      number: 1,
    })
    .returning();
  return {
    owner,
    author,
    first,
    second,
    outsider,
    project,
    task: task!,
    workspaceId: owner.workspace.id,
  };
}

async function mentioned() {
  const rows = await db
    .select({ userId: schema.notificationTable.userId })
    .from(schema.notificationTable)
    .where(eq(schema.notificationTable.type, "task_mention"));
  return rows.map((row) => row.userId).sort();
}

async function postThenEdit(
  setup: Awaited<ReturnType<typeof seed>>,
  before: string,
  after: string,
) {
  const comment = await createComment(setup.task.id, setup.author.id, before);
  await db.delete(schema.notificationTable);
  await updateComment(setup.author.id, comment.id, after, setup.workspaceId);
}

it("notifies only the person an edit newly mentions", async () => {
  const s = await seed();
  await postThenEdit(
    s,
    `hi ${mention(s.first.id)}`,
    `hi ${mention(s.first.id)} ${mention(s.second.id)}`,
  );
  expect(await mentioned()).toEqual([s.second.id]);
});

it("notifies nobody when an edit keeps existing mentions", async () => {
  const s = await seed();
  await postThenEdit(
    s,
    `hi ${mention(s.first.id)}`,
    `hello ${mention(s.first.id)}`,
  );
  expect(await mentioned()).toEqual([]);
});

it("ignores a mention of a non-member", async () => {
  const s = await seed();
  await postThenEdit(s, "hi", `hi ${mention(s.outsider.id)}`);
  expect(await mentioned()).toEqual([]);
});

it("sends nothing when an edit removes a mention, and starts no comment.created rule", async () => {
  const s = await seed();
  mockAuthenticatedSession(s.owner.user);
  const response = await projectAccessApi()(
    `/automation/project/${s.project.id}`,
    {
      method: "POST",
      body: {
        name: "On comment",
        trigger: { kind: "event", event: "comment.created" },
        conditions: [],
        actions: [{ type: "set_priority", priority: "high" }],
      },
    },
  );
  expect(response.status, await response.clone().text()).toBe(200);
  await postThenEdit(s, `hi ${mention(s.first.id)}`, "hi");
  await drainAutomationRuns();
  expect(await mentioned()).toEqual([]);
  // One run, from the creation; the edit started none.
  expect(await db.select().from(schema.automationRunTable)).toHaveLength(1);
});
