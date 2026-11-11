import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { AutomationsSection } from "@/components/project/automations/automations-section";
import type { Automation } from "@/fetchers/automation/types";

const m = vi.hoisted(() => ({
  canUpdate: true,
  automations: [] as unknown[],
  isError: false,
  setEnabled: vi.fn(),
  reorder: vi.fn(),
}));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
}));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({ canUpdateProjects: () => m.canUpdate }),
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "w1" } }),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: { slug: "KAN" } }),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: { hasSmtp: true } }),
}));
vi.mock("@/components/automation/references/use-reference-lookup", () => ({
  useReferenceLookup: () => () => undefined,
}));
vi.mock("@/components/automation/references/use-reference-providers", () => ({
  useReferenceProviders: () => ({ items: [], isLoading: false }),
}));
vi.mock("@/hooks/queries/automation/use-get-automations", () => ({
  useGetAutomations: () => ({
    isLoading: false,
    isError: m.isError,
    data: m.automations,
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/queries/automation/use-get-automation-runs", () => ({
  useGetAutomationRuns: () => ({ isLoading: false, data: { pages: [] } }),
}));
vi.mock("@/hooks/mutations/automation/use-set-automation-enabled", () => ({
  useSetAutomationEnabled: () => ({ mutate: m.setEnabled }),
}));
vi.mock("@/hooks/mutations/automation/use-reorder-automations", () => ({
  useReorderAutomations: () => ({ mutate: m.reorder }),
}));
vi.mock("@/hooks/mutations/automation/use-save-automation", () => ({
  useSaveAutomation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/mutations/automation/use-delete-automation", () => ({
  useDeleteAutomation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function automation(patch: Partial<Automation>): Automation {
  return {
    id: "a1",
    projectId: "p1",
    name: "Unassign when done",
    kind: "event",
    enabled: true,
    position: 0,
    trigger: { kind: "event", event: "task.created" },
    conditions: [],
    actions: [{ type: "unassign" }],
    createdBy: null,
    createdAt: "2026-11-11T00:00:00.000Z",
    updatedAt: "2026-11-11T00:00:00.000Z",
    ...patch,
  } as Automation;
}

describe("AutomationsSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.canUpdate = true;
    m.isError = false;
    m.automations = [
      automation({ id: "a1", name: "First", position: 1 }),
      automation({ id: "a2", name: "Second", position: 4, enabled: false }),
      automation({
        id: "b1",
        name: "Ship it",
        kind: "manual_card",
        trigger: { kind: "manual_card" },
      }),
    ];
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  });
  afterEach(cleanup);

  it("lists rules with a toggle that turns one off", () => {
    render(<AutomationsSection projectId="p1" />);
    const [toggle] = screen.getAllByRole("switch", {
      name: "settings:automations.row.enable",
    }) as HTMLElement[];
    expect(screen.getByText("First")).toBeTruthy();
    expect(screen.getByText("Second")).toBeTruthy();
    expect(screen.queryByText("Ship it")).toBeNull();

    fireEvent.click(toggle as HTMLElement);
    expect(m.setEnabled).toHaveBeenCalledWith(
      { id: "a1", enabled: false },
      expect.anything(),
    );
  });

  it("reorders from the keyboard, reusing the tab's positions", () => {
    render(<AutomationsSection projectId="p1" />);
    const [handle] = screen.getAllByRole("button", {
      name: "settings:automations.row.dragHandle",
    });
    fireEvent.keyDown(handle as HTMLElement, {
      key: "ArrowDown",
      altKey: true,
    });
    expect(m.reorder).toHaveBeenCalledWith(
      [
        { id: "a2", position: 1 },
        { id: "a1", position: 4 },
      ],
      expect.anything(),
    );
  });

  it("shows an error toast when a reorder fails", async () => {
    const { toast } = await import("@/lib/toast");
    m.reorder.mockImplementation(
      (_positions, options: { onError: (error: Error) => void }) =>
        options.onError(new Error("Reorder failed")),
    );
    render(<AutomationsSection projectId="p1" />);
    const [handle] = screen.getAllByRole("button", {
      name: "settings:automations.row.dragHandle",
    });
    fireEvent.keyDown(handle as HTMLElement, {
      key: "ArrowDown",
      altKey: true,
    });
    expect(toast.error).toHaveBeenCalledWith("Reorder failed");
  });

  it("keeps keyboard focus on the moved row's handle", () => {
    render(<AutomationsSection projectId="p1" />);
    const [handle] = screen.getAllByRole("button", {
      name: "settings:automations.row.dragHandle",
    }) as HTMLElement[];
    (handle as HTMLElement).focus();
    fireEvent.keyDown(handle as HTMLElement, {
      key: "ArrowDown",
      altKey: true,
    });
    expect(document.activeElement).toBe(handle);
  });

  it("shows an empty state per tab", () => {
    m.automations = [];
    render(<AutomationsSection projectId="p1" />);
    expect(
      screen.getByText("settings:automations.empty.rulesTitle"),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", {
        name: /settings:automations.create.rule/,
      }).length,
    ).toBeGreaterThan(0);
  });

  it("is read-only without project:update", () => {
    m.canUpdate = false;
    render(<AutomationsSection projectId="p1" />);
    expect(screen.getByText("settings:automations.readOnly")).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: "settings:automations.row.dragHandle",
      }),
    ).toBeNull();
  });

  it("opens the builder from a row", () => {
    render(<AutomationsSection projectId="p1" />);
    const list = screen.getAllByRole("list")[0] as HTMLElement;
    fireEvent.click(within(list).getByText("First"));
    expect(
      screen.getByText("settings:automations.builder.editTitle"),
    ).toBeTruthy();
    expect(
      (
        screen.getByLabelText(
          "settings:automations.builder.name",
        ) as HTMLInputElement
      ).value,
    ).toBe("First");
  });

  it("offers a retry when the list fails to load", () => {
    m.isError = true;
    render(<AutomationsSection projectId="p1" />);
    expect(screen.getByRole("alert").textContent).toContain(
      "settings:automations.loadError",
    );
  });
});
