import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { AutomationRunFilters } from "@/fetchers/automation/get-automation-runs";
import type { Automation, AutomationRun } from "@/fetchers/automation/types";
import { RunLogSheet } from "./run-log-sheet";

const m = vi.hoisted(() => ({
  calls: [] as unknown[][],
  pages: [] as unknown[][],
  hasNextPage: false,
  fetchNextPage: vi.fn(),
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US" },
  }),
}));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/hooks/queries/automation/use-get-automation-runs", () => ({
  useGetAutomationRuns: (...args: unknown[]) => {
    m.calls.push(args);
    return {
      isLoading: false,
      isError: false,
      data: { pages: m.pages },
      hasNextPage: m.hasNextPage,
      isFetchingNextPage: false,
      fetchNextPage: m.fetchNextPage,
    };
  },
}));

function run(id: string): AutomationRun {
  return {
    id,
    automationId: "a1",
    automationName: `Run ${id}`,
    taskId: null,
    taskNumber: null,
    triggeredByUserId: null,
    triggeredByName: null,
    triggerEvent: null,
    status: "succeeded",
    stepResults: [],
    error: null,
    taskCount: null,
    createdAt: "2026-11-11T00:00:00.000Z",
    updatedAt: "2026-11-11T00:00:00.000Z",
  };
}

function renderSheet(
  onFiltersChange = vi.fn(),
  filters: AutomationRunFilters = {},
) {
  render(
    <RunLogSheet
      open
      onOpenChange={vi.fn()}
      filters={filters}
      onFiltersChange={onFiltersChange}
      automations={[{ id: "a1", name: "Rule one" } as Automation]}
      workspaceId="w1"
      projectId="p1"
      projectSlug="KAN"
    />,
  );
  return onFiltersChange;
}

describe("RunLogSheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.calls = [];
    m.pages = [];
    m.hasNextPage = false;
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  });
  afterEach(cleanup);

  it("lists every loaded page and loads the next one", () => {
    m.pages = [[run("r1"), run("r2")], [run("r3")]];
    m.hasNextPage = true;
    renderSheet();
    expect(screen.getByText("Run r1")).toBeTruthy();
    expect(screen.getByText("Run r3")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:automations.runLog.loadMore",
      }),
    );
    expect(m.fetchNextPage).toHaveBeenCalled();
  });

  it("hides Load more on the last page and shows the empty state", () => {
    renderSheet();
    expect(screen.getByText("settings:automations.runLog.empty")).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: "settings:automations.runLog.loadMore",
      }),
    ).toBeNull();
  });

  it("queries with the current filters and changes the status filter", async () => {
    const onFiltersChange = renderSheet(vi.fn(), { automationId: "a1" });
    expect(m.calls.at(-1)?.slice(0, 2)).toEqual(["p1", { automationId: "a1" }]);
    fireEvent.click(
      screen.getByRole("button", {
        name: /^settings:automations.runLog.filterStatus/,
      }),
    );
    fireEvent.click(
      await screen.findByRole("option", {
        name: /settings:automations.runLog.status.failed/,
      }),
    );
    expect(onFiltersChange).toHaveBeenCalledWith({
      automationId: "a1",
      status: "failed",
    });
  });
});
