import { describe, expect, it } from "vite-plus/test";
import { recipientCandidates } from "./recipient-candidates";

const none = {
  assignee: false,
  originator: false,
  mentioned: false,
  userIds: [],
};
const mention = (id: string) => `<kaneo-mention id="${id}"></kaneo-mention>`;
const sources = {
  assigneeId: "a",
  createdBy: "c",
  commentContent: `hi ${mention("m1")} and ${mention("m2")}`,
};

describe("recipientCandidates", () => {
  it("adds the assignee once and ignores an empty assignee", () => {
    const recipients = { ...none, assignee: true, userIds: ["a", "b"] };
    expect(recipientCandidates(recipients, sources)).toEqual(["a", "b"]);
    expect(
      recipientCandidates(recipients, { ...sources, assigneeId: null }),
    ).toEqual(["a", "b"]);
  });

  it("adds the originator, and nothing when it is unknown", () => {
    const recipients = { ...none, originator: true };
    expect(recipientCandidates(recipients, sources)).toEqual(["c"]);
    expect(
      recipientCandidates(recipients, { ...sources, createdBy: null }),
    ).toEqual([]);
  });

  it("parses mentions from the triggering comment only", () => {
    const recipients = { ...none, mentioned: true };
    expect(recipientCandidates(recipients, sources)).toEqual(["m1", "m2"]);
    expect(
      recipientCandidates(recipients, { ...sources, commentContent: null }),
    ).toEqual([]);
  });

  it("dedupes across every option", () => {
    const recipients = {
      assignee: true,
      originator: true,
      mentioned: true,
      userIds: ["c", "m1"],
    };
    expect(
      recipientCandidates(recipients, {
        assigneeId: "m2",
        createdBy: "c",
        commentContent: sources.commentContent,
      }).sort(),
    ).toEqual(["c", "m1", "m2"]);
  });
});
