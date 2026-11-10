import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { findTaskLabelCopy, findWorkspaceLabel } from "./label-target";

const { fake } = await vi.hoisted(async () => {
  const { queuedDb } = await import("../queued-db");
  return { fake: queuedDb() };
});
vi.mock("../../../database", () => ({ default: fake.db }));

describe("label targets", () => {
  beforeEach(() => fake.reset());

  it("finds a workspace label", async () => {
    fake.queue({ id: "label-bug", name: "bug" });
    expect(await findWorkspaceLabel("label-bug", "ws-1")).toEqual({
      id: "label-bug",
      name: "bug",
    });
  });

  it("rejects a label that is not a workspace label here", async () => {
    fake.queue(undefined);
    await expect(findWorkspaceLabel("copy-1", "ws-1")).rejects.toThrow(
      "Label not found",
    );
  });

  it("finds the task copy by name", async () => {
    fake.queue({ id: "copy-1" });
    expect(await findTaskLabelCopy("task-1", "bug")).toEqual({ id: "copy-1" });
  });
});
