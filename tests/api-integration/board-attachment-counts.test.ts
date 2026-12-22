import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import getTask from "../../apps/api/src/task/controllers/get-task";
import getTasks from "../../apps/api/src/task/controllers/get-tasks";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

describe("API integration: board attachment counts", () => {
  beforeEach(resetTestDatabase);

  it("counts finalized description and comment assets, ignoring drafts", async () => {
    const member = await createWorkspaceMember();
    const { project } = await createProjectFixture({
      workspaceId: member.workspace.id,
    });
    const [withFiles, withoutFiles] = await db
      .insert(schema.taskTable)
      .values([
        { projectId: project.id, title: "With files", number: null },
        { projectId: project.id, title: "Without files", number: null },
      ])
      .returning();
    await db.insert(schema.assetTable).values(
      ["description", "comment", "draft", "draft-pending"].map((surface) => ({
        workspaceId: member.workspace.id,
        projectId: project.id,
        taskId: withFiles.id,
        objectKey: `test/${withFiles.id}/${surface}`,
        filename: `${surface}.png`,
        mimeType: "image/png",
        size: 12,
        surface,
      })),
    );

    const { data } = await getTasks(project.id);
    const tasks = data.columns.flatMap((column) => column.tasks);
    expect(tasks.find((t) => t.id === withFiles.id)?.attachmentCount).toBe(2);
    expect(tasks.find((t) => t.id === withoutFiles.id)?.attachmentCount).toBe(
      0,
    );
    // Realtime patches this single read into the board, so it must agree.
    await expect(getTask(withFiles.id, true)).resolves.toMatchObject({
      attachmentCount: 2,
    });
    await expect(getTask(withoutFiles.id, true)).resolves.toMatchObject({
      attachmentCount: 0,
    });
  });
});
