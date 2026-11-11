import { describe, expect, it } from "vite-plus/test";
import { EVENT_ALIASES, readEventSubject } from "./event-subject";

describe("readEventSubject", () => {
  it("reads project, task, actor and chain", () => {
    expect(
      readEventSubject("task.priority_changed", {
        projectId: "p",
        taskId: "t",
        userId: "u",
        automationChain: ["a", 3],
      }),
    ).toEqual({
      event: "task.priority_changed",
      projectId: "p",
      taskId: "t",
      actorId: "u",
      automationChain: ["a"],
    });
  });

  it("takes the creator, not the assignee, for task.created", () => {
    const subject = readEventSubject("task.created", {
      projectId: "p",
      taskId: "t",
      userId: "assignee",
      currentUserId: "creator",
    });
    expect(subject?.actorId).toBe("creator");
  });

  it("reads columns for status changes, keeping unknown apart from null", () => {
    expect(
      readEventSubject("task.status_changed", {
        projectId: "p",
        taskId: "t",
        oldColumnId: "a",
        newColumnId: null,
      }),
    ).toMatchObject({ fromColumnId: "a", toColumnId: null });
    const bare = readEventSubject("task.status_changed", {
      projectId: "p",
      taskId: "t",
    });
    expect(bare && "toColumnId" in bare).toBe(false);
  });

  it("ignores payloads without a project or task", () => {
    expect(readEventSubject("comment.created", { taskId: "t" })).toBeNull();
    expect(readEventSubject("comment.created", { projectId: "p" })).toBeNull();
    expect(readEventSubject("comment.created", null)).toBeNull();
  });
});

describe("EVENT_ALIASES", () => {
  it("treats unassigning as an assignee change", () => {
    expect(EVENT_ALIASES["task.unassigned"]).toBe("task.assignee_changed");
  });
});
