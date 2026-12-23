import { expect, it } from "vite-plus/test";
import { memberActivityText } from "./member-activity-text";

const t = (key: string, options?: Record<string, unknown>) =>
  `${key}${options ? JSON.stringify(options) : ""}`;

it.each([
  ["member_added", { isSelf: true }, "activity:joinedCard"],
  ["member_removed", { isSelf: true }, "activity:leftCard"],
  [
    "member_added",
    { isSelf: false, memberName: "Ada" },
    'activity:addedMember{"name":"Ada"}',
  ],
  [
    "member_removed",
    { isSelf: false, memberName: "Ada" },
    'activity:removedMember{"name":"Ada"}',
  ],
])("%s %j reads %s", (type, eventData, expected) => {
  expect(memberActivityText(type, eventData, t)).toBe(expected);
});

it("ignores other activity types", () => {
  expect(memberActivityText("assignee_changed", {}, t)).toBeNull();
});
