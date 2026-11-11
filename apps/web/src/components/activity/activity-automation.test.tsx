import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import Activity from "./index";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "w1" } }),
}));
vi.mock("@/hooks/queries/workspace-users/use-get-workspace-users", () => ({
  default: () => ({
    data: [{ user: { id: "u1", name: "Ada", email: "ada@example.test" } }],
  }),
}));
vi.mock("@/lib/format", () => ({
  formatDateMedium: () => "date",
  formatRelativeTime: () => "2m ago",
}));
vi.mock("@/lib/i18n/domain", () => ({
  getPriorityLabel: (value: string) => value,
  getStatusLabel: (value: string) => value,
}));
vi.mock("./comment-card", () => ({ default: () => null }));
vi.mock("../ui/timeline", () => ({
  TimelineItem: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  TimelineContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const line = (userId: string | null, kind?: string) =>
  render(
    <Activity
      step={1}
      activity={{
        id: "a1",
        type: "priority_changed",
        content: null,
        createdAt: "2026-11-11T00:00:00Z",
        taskId: "t1",
        userId,
        eventData: {
          oldPriority: "low",
          newPriority: "high",
          automation: { id: "r1", name: "Escalate", kind },
        },
      }}
    />,
  ).container.textContent;

describe("Activity automation attribution", () => {
  afterEach(cleanup);

  it("credits the member and names the button", () => {
    const text = line("u1", "manual_card");
    expect(text).toMatch(/^Ada /);
    expect(text).toContain(
      'activity:automation.viaButton:{"button":"Escalate"}',
    );
  });

  it("leads with the rule and names who triggered it", () => {
    const text = line("u1", "event");
    expect(text).toMatch(/^Escalate /);
    expect(text).toContain('activity:automation.triggeredBy:{"user":"Ada"}');
  });

  it("marks due-date rules", () => {
    const text = line(null, "due_relative");
    expect(text).toMatch(/^Escalate /);
    expect(text).toContain("activity:automation.byDueDate");
  });

  it("leaves ordinary activity alone", () => {
    const { container } = render(
      <Activity
        step={1}
        activity={{
          id: "a2",
          type: "priority_changed",
          content: null,
          createdAt: "2026-11-11T00:00:00Z",
          taskId: "t1",
          userId: "u1",
          eventData: { oldPriority: "low", newPriority: "high" },
        }}
      />,
    );
    expect(container.textContent).not.toContain("activity:automation");
  });
});
