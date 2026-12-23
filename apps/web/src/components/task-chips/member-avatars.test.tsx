import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { MemberAvatars } from "./member-avatars";

const prefs = vi.hoisted(() => ({ showMembers: true }));
const people = ["a", "b", "c", "d", "e"].map((id) => ({
  userId: id,
  user: { name: `User ${id.toUpperCase()}`, image: null },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, o?: { names?: string }) => `${key}:${o?.names}`,
  }),
}));
vi.mock("@/store/user-preferences", () => ({
  useUserPreferencesStore: (select: (s: typeof prefs) => unknown) =>
    select(prefs),
}));
vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({ useGetActiveWorkspaceUsers: () => ({ data: { members: people } }) }),
);

beforeEach(() => {
  prefs.showMembers = true;
});
afterEach(cleanup);

it("shows three avatars and a +N overflow bubble", () => {
  render(
    <MemberAvatars
      workspaceId="w"
      task={{ memberIds: ["a", "b", "c", "d", "e"], userId: null }}
    />,
  );
  expect(screen.getByText("+2")).toBeInTheDocument();
  expect(screen.getByText("UA")).toBeInTheDocument();
  expect(screen.queryByText("UD")).toBeNull();
});

it("labels the group with every member name", () => {
  render(
    <MemberAvatars
      workspaceId="w"
      task={{ memberIds: ["a", "d"], userId: null }}
    />,
  );
  expect(
    screen.getByRole("group", {
      name: "tasks:members.onCard:User A, User D",
    }),
  ).toBeInTheDocument();
});

it("leaves out the assignee when they are also a member", () => {
  render(
    <MemberAvatars
      workspaceId="w"
      task={{ memberIds: ["a", "b"], userId: "a" }}
    />,
  );
  expect(screen.getByRole("group")).toHaveAttribute("title", "User B");
});

it("renders nothing when the only member is the assignee", () => {
  const { container } = render(
    <MemberAvatars workspaceId="w" task={{ memberIds: ["a"], userId: "a" }} />,
  );
  expect(container).toBeEmptyDOMElement();
});

it("renders nothing when the preference is off", () => {
  prefs.showMembers = false;
  const { container } = render(
    <MemberAvatars workspaceId="w" task={{ memberIds: ["a"], userId: null }} />,
  );
  expect(container).toBeEmptyDOMElement();
});
