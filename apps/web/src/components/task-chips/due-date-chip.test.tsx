import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import { DueDateChip } from "./due-date-chip";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { date?: string }) =>
      options?.date ? `${key}:${options.date}` : key,
    i18n: { resolvedLanguage: "en-US" },
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));
vi.mock("@/components/task/task-due-date-popover", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

const makeTask = (dueDate: string | null) => ({ id: "t1", dueDate }) as Task;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("renders overdue styling and text for a past due date on an open task", () => {
  render(<DueDateChip task={makeTask("2026-06-01T12:00:00Z")} />);
  const chip = screen.getByRole("button");
  expect(chip.className).toContain("text-due-overdue");
  expect(chip.textContent).toContain("tasks:due.overdue");
});

it("renders the date without overdue styling or text when completed", () => {
  render(<DueDateChip task={makeTask("2026-06-01T12:00:00Z")} isCompleted />);
  const chip = screen.getByRole("button");
  expect(chip.className).not.toContain("text-due-overdue");
  expect(chip.textContent).not.toContain("overdue");
  expect(chip.textContent?.trim()).not.toBe("");
});

it("renders nothing without a due date", () => {
  const { container } = render(<DueDateChip task={makeTask(null)} />);
  expect(container).toBeEmptyDOMElement();
});
