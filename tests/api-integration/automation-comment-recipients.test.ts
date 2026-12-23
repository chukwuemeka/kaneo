import { eq } from "drizzle-orm";
import { beforeEach, expect, it } from "vite-plus/test";
import createComment from "../../apps/api/src/activity/controllers/create-comment";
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

it("notifies exactly the creator and the mentioned member of a comment", async () => {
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
  const [creator, mentioned, commenter, bystander] = [
    await join(),
    await join(),
    await join(),
    await join(),
  ];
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
      createdBy: creator.id,
    })
    .returning();
  mockAuthenticatedSession(owner.user);
  const response = await projectAccessApi()(
    `/automation/project/${project.id}`,
    {
      method: "POST",
      body: {
        name: "Tell the people involved",
        trigger: { kind: "event", event: "comment.created" },
        conditions: [],
        actions: [
          {
            type: "notify_members",
            recipients: { originator: true, mentioned: true },
            messageTemplate: "New comment",
          },
        ],
      },
    },
  );
  expect(response.status, await response.clone().text()).toBe(200);

  await createComment(
    task!.id,
    commenter.id,
    `Please look ${mention(mentioned.id)} ${mention(outsider.id)}`,
  );
  await drainAutomationRuns();

  const notified = await db
    .select({ userId: schema.notificationTable.userId })
    .from(schema.notificationTable)
    .where(eq(schema.notificationTable.type, "automation_message"));
  expect(notified.map((row) => row.userId).sort()).toEqual(
    [creator.id, mentioned.id].sort(),
  );
  expect(notified.map((row) => row.userId)).not.toContain(bystander.id);
});
