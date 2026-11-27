import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { resolveLabelColor } from "@/lib/label-color";
import type Task from "@/types/task";
import { LabelChips } from "./label-chips";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

vi.mock("@/components/task/task-labels-popover", () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

afterEach(() => {
  cleanup();
});

const makeTask = (labels: { id: string; name: string; color: string }[]) =>
  ({ id: "task-1", labels }) as unknown as Task;

describe("LabelChips", () => {
  it("renders each visible label name", () => {
    render(
      <LabelChips
        workspaceId="ws"
        task={makeTask([
          { id: "1", name: "Bug", color: "red" },
          { id: "2", name: "Feature", color: "blue" },
        ])}
      />,
    );

    expect(screen.getByText("Bug")).toBeInTheDocument();
    expect(screen.getByText("Feature")).toBeInTheDocument();
  });

  it("fills the pill with the resolved label colour and renders no dot", () => {
    render(
      <LabelChips
        workspaceId="ws"
        task={makeTask([{ id: "1", name: "Bug", color: "red" }])}
      />,
    );

    const pill = screen.getByText("Bug").parentElement as HTMLElement;
    const color = resolveLabelColor("red");
    expect(pill.getAttribute("style")).toContain("color-mix");
    expect(pill.getAttribute("style")).toContain(color);
    expect(pill.querySelector('[aria-hidden="true"]')).toBeNull();
  });

  it("shows +N when labels exceed max", () => {
    render(
      <LabelChips
        workspaceId="ws"
        max={1}
        task={makeTask([
          { id: "1", name: "A", color: "red" },
          { id: "2", name: "B", color: "blue" },
          { id: "3", name: "C", color: "green" },
        ])}
      />,
    );

    expect(screen.getByText("+2")).toBeInTheDocument();
    expect(screen.queryByText("B")).toBeNull();
  });

  it("renders nothing without labels", () => {
    const { container } = render(
      <LabelChips workspaceId="ws" task={makeTask([])} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
