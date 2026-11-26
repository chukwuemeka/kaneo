import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { AutomationScopeContext } from "../references/automation-references";
import { ProjectPicker } from "./project-picker";

const m = vi.hoisted(() => ({
  projects: [] as { id: string; name: string; icon?: string }[],
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({ data: m.projects, isLoading: false }),
}));
// Render the options as plain text so the test reads what would be offered.
vi.mock("./option-picker", () => ({
  OptionPicker: ({
    label,
    options,
  }: {
    label: string;
    options: { value: string; label: string }[];
  }) => (
    <ul aria-label={label}>
      {options.map((option) => (
        <li key={option.value}>{option.label}</li>
      ))}
    </ul>
  ),
}));

function renderPicker(includeCurrent?: boolean) {
  return render(
    <AutomationScopeContext.Provider
      value={{ projectId: "p1", workspaceId: "w1" }}
    >
      <ProjectPicker
        value={[]}
        onChange={() => {}}
        includeCurrent={includeCurrent}
      />
    </AutomationScopeContext.Provider>,
  );
}

describe("ProjectPicker", () => {
  afterEach(() => {
    cleanup();
    m.projects = [];
  });

  it("lists workspace projects without the current one", () => {
    m.projects = [
      { id: "p1", name: "Current" },
      { id: "p2", name: "Other", icon: "Layout" },
    ];
    renderPicker();
    expect(screen.getByText("Other")).toBeTruthy();
    expect(screen.queryByText("Current")).toBeNull();
    expect(
      screen.getByLabelText("settings:automations.references.project"),
    ).toBeTruthy();
  });

  it("keeps the current project with includeCurrent", () => {
    m.projects = [
      { id: "p1", name: "Current" },
      { id: "p2", name: "Other" },
    ];
    renderPicker(true);
    expect(screen.getByText("Current")).toBeTruthy();
    expect(screen.getByText("Other")).toBeTruthy();
  });
});
