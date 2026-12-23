import { beforeEach, expect, it, vi } from "vite-plus/test";

const { members } = vi.hoisted(() => ({ members: vi.fn() }));
vi.mock("../../../database", () => ({
  default: { select: () => ({ from: () => ({ where: members }) }) },
}));

import { memberRecipients } from "./member-recipients";

const recipients = {
  assignee: false,
  originator: true,
  mentioned: true,
  userIds: [],
};

beforeEach(() => vi.clearAllMocks());

it("keeps only candidates the workspace lookup returns", async () => {
  members.mockResolvedValue([{ userId: "m1" }]);
  const ids = await memberRecipients(
    recipients,
    {
      assigneeId: null,
      createdBy: "removed",
      commentContent:
        '<kaneo-mention id="m1"></kaneo-mention><kaneo-mention id="outsider"></kaneo-mention>',
    },
    "ws",
  );
  expect(ids).toEqual(["m1"]);
});

it("does not query when nothing resolves", async () => {
  expect(
    await memberRecipients(
      recipients,
      { assigneeId: null, createdBy: null, commentContent: null },
      "ws",
    ),
  ).toEqual([]);
  expect(members).not.toHaveBeenCalled();
});
