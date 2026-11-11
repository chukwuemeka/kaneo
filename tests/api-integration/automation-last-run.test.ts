import { beforeEach, describe, expect, it } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";
import { projectAccessApi } from "./helpers/project-access/project-access-api";

beforeEach(resetTestDatabase);

type ListedAutomation = {
  id: string;
  lastRunStatus: string | null;
  lastRunAt: string | null;
};

const api = (path: string) => projectAccessApi()(`/automation${path}`);

async function insertRule(projectId: string, name: string) {
  const [rule] = await db
    .insert(schema.automationTable)
    .values({
      projectId,
      name,
      kind: "manual_card",
      trigger: { kind: "manual_card" },
      actions: [{ type: "unassign" }],
    })
    .returning();
  if (!rule) throw new Error("rule not inserted");
  return rule;
}

describe("automation list last run", () => {
  it("reports each rule's newest run and nothing from other projects", async () => {
    const owner = await createWorkspaceMember({ role: "owner" });
    const { project } = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    const { project: other } = await createProjectFixture({
      workspaceId: owner.workspace.id,
    });
    if (!project || !other) throw new Error("project fixtures missing");
    mockAuthenticatedSession(owner.user);

    const neverRan = await insertRule(project.id, "Never ran");
    const failing = await insertRule(project.id, "Failing");
    const elsewhere = await insertRule(other.id, "Elsewhere");

    const older = new Date("2026-11-01T10:00:00.000Z");
    const newer = new Date("2026-11-02T10:00:00.000Z");
    const newest = new Date("2026-11-03T10:00:00.000Z");
    await db.insert(schema.automationRunTable).values([
      { automationId: failing.id, status: "succeeded", createdAt: older },
      { automationId: failing.id, status: "failed", createdAt: newer },
      // A later run in another project must not affect this project's rows.
      { automationId: elsewhere.id, status: "succeeded", createdAt: newest },
    ]);

    const response = await api(`/project/${project.id}`);
    expect(response.status).toBe(200);
    const listed = (await response.json()) as ListedAutomation[];

    expect(listed.map((rule) => rule.id).sort()).toEqual(
      [neverRan.id, failing.id].sort(),
    );
    expect(listed.find((rule) => rule.id === neverRan.id)).toMatchObject({
      lastRunStatus: null,
      lastRunAt: null,
    });
    const failingRow = listed.find((rule) => rule.id === failing.id);
    expect(failingRow?.lastRunStatus).toBe("failed");
    expect(new Date(failingRow?.lastRunAt ?? "").toISOString()).toBe(
      newer.toISOString(),
    );
  });
});
