import { describe, expect, it } from "vite-plus/test";
import { readProjectChangeSubjects } from "./read-project-change-subjects";

const payload = {
  taskId: "t1",
  userId: "u1",
  fromProjectId: "a",
  toProjectId: "b",
  automationChain: ["rule-1"],
};

describe("readProjectChangeSubjects", () => {
  it("reads an arrived and a left subject", () => {
    expect(readProjectChangeSubjects(payload)).toEqual([
      {
        event: "task.project_changed",
        taskId: "t1",
        actorId: "u1",
        automationChain: ["rule-1"],
        projectId: "b",
        projectChange: { direction: "arrived", otherProjectId: "a" },
      },
      {
        event: "task.project_changed",
        taskId: "t1",
        actorId: "u1",
        automationChain: ["rule-1"],
        projectId: "a",
        projectChange: { direction: "left", otherProjectId: "b" },
      },
    ]);
  });

  it.each(["taskId", "fromProjectId", "toProjectId"])(
    "reads nothing without %s",
    (key) => {
      expect(
        readProjectChangeSubjects({ ...payload, [key]: undefined }),
      ).toEqual([]);
    },
  );

  it("reads nothing when the project did not change", () => {
    expect(readProjectChangeSubjects({ ...payload, toProjectId: "a" })).toEqual(
      [],
    );
  });

  it("reads nothing from a non-object", () => {
    expect(readProjectChangeSubjects(null)).toEqual([]);
  });

  it("defaults the chain to empty", () => {
    const [subject] = readProjectChangeSubjects({
      ...payload,
      automationChain: undefined,
    });
    expect(subject?.automationChain).toEqual([]);
  });
});
