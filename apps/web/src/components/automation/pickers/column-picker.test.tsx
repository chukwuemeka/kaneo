import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { AutomationScopeContext } from "../references/automation-references";
import { ColumnPicker } from "./column-picker";

const m = vi.hoisted(() => ({
  byProject: {} as Record<string, { id: string; name: string; slug: string }[]>,
  requested: [] as string[],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/column/use-get-columns", () => ({
  useGetColumns: (projectId: string) => {
    m.requested.push(projectId);
    return { data: m.byProject[projectId], isLoading: false };
  },
}));
vi.mock("./option-picker", () => ({
  OptionPicker: ({
    options,
  }: {
    options: { value: string; label: string }[];
  }) => (
    <ul>
      {options.map((option) => (
        <li key={option.value}>{option.label}</li>
      ))}
    </ul>
  ),
}));

function renderPicker(projectId?: string) {
  return render(
    <AutomationScopeContext.Provider
      value={{ projectId: "p1", workspaceId: "w1" }}
    >
      <ColumnPicker value={[]} onChange={() => {}} projectId={projectId} />
    </AutomationScopeContext.Provider>,
  );
}

describe("ColumnPicker", () => {
  afterEach(() => {
    cleanup();
    m.requested = [];
    m.byProject = {
      p1: [{ id: "c1", name: "Scope column", slug: "to-do" }],
      p2: [{ id: "c2", name: "Target column", slug: "to-do" }],
    };
  });

  it("loads the scope's columns by default", () => {
    m.byProject = { p1: [{ id: "c1", name: "Scope column", slug: "to-do" }] };
    renderPicker();
    expect(screen.getByText("Scope column")).toBeTruthy();
    expect(m.requested.every((id) => id === "p1")).toBe(true);
  });

  it("loads the given project's columns instead", () => {
    m.byProject = {
      p1: [{ id: "c1", name: "Scope column", slug: "to-do" }],
      p2: [{ id: "c2", name: "Target column", slug: "to-do" }],
    };
    renderPicker("p2");
    expect(screen.getByText("Target column")).toBeTruthy();
    expect(screen.queryByText("Scope column")).toBeNull();
    expect(m.requested).not.toContain("p1");
  });

  it("stays disabled with an empty project override", () => {
    renderPicker("");
    expect(m.requested.every((id) => id === "")).toBe(true);
  });
});
