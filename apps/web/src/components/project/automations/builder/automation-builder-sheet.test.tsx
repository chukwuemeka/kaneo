import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { HttpError } from "@/lib/http-error";
import type { AutomationDraft } from "@/components/automation/model/automation-draft";
import { AutomationBuilderSheet } from "./automation-builder-sheet";

const m = vi.hoisted(() => ({ save: vi.fn() }));

vi.mock("@/lib/i18n", () => ({ i18n: { t: (key: string) => key } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
}));
vi.mock("@/lib/toast", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: { hasSmtp: true } }),
}));
vi.mock("@/components/automation/references/use-reference-lookup", () => ({
  useReferenceLookup: () => () => undefined,
}));
vi.mock("@/components/automation/references/use-reference-providers", () => ({
  useReferenceProviders: () => ({ items: ["github"], isLoading: false }),
}));
vi.mock("@/components/automation/references/use-reference-columns", () => ({
  useReferenceColumns: () => ({ items: [], isLoading: false }),
}));
vi.mock("@/hooks/mutations/automation/use-save-automation", () => ({
  useSaveAutomation: () => ({ mutateAsync: m.save, isPending: false }),
}));
vi.mock("@/hooks/mutations/automation/use-rotate-webhook-secret", () => ({
  useRotateWebhookSecret: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const V = "settings:automations.builder.validation";

function open(draft: AutomationDraft, onClose = vi.fn()) {
  render(
    <AutomationBuilderSheet
      projectId="p1"
      draft={draft}
      draftKey="1"
      onClose={onClose}
    />,
  );
  return onClose;
}

const saveButton = () =>
  screen.getByRole("button", {
    name: "settings:automations.builder.save",
  }) as HTMLButtonElement;

describe("AutomationBuilderSheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
  });
  afterEach(cleanup);

  it("points at blank values and keeps Save disabled", () => {
    open({
      name: "",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions: [{ type: "move_to_column", columnId: "" }],
    });
    expect(screen.getByText(`${V}.pickColumn`)).toBeTruthy();
    expect(saveButton().disabled).toBe(true);
  });

  it("asks buttons for a label", () => {
    open({
      name: "",
      trigger: { kind: "manual_card" },
      conditions: [],
      actions: [{ type: "unassign" }],
    });
    expect(screen.getByText(`${V}.labelRequired`)).toBeTruthy();
    fireEvent.change(
      screen.getByLabelText("settings:automations.builder.buttonLabel"),
      { target: { value: "Ship it" } },
    );
    expect(screen.queryByText(`${V}.labelRequired`)).toBeNull();
    expect(saveButton().disabled).toBe(false);
  });

  it("saves with the sentence as the default name", async () => {
    m.save.mockResolvedValue({});
    const onClose = open({
      name: "",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions: [{ type: "unassign" }],
    });
    fireEvent.click(saveButton());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [{ id, data }] = m.save.mock.calls[0] as [
      { id?: string; data: { name: string; actions: unknown[] } },
    ];
    expect(id).toBeUndefined();
    expect(data.name.length).toBeGreaterThan(0);
    expect(data.actions).toEqual([{ type: "unassign" }]);
  });

  it("shows the API's 400 message beside the step", async () => {
    m.save.mockRejectedValue(
      new HttpError(400, "Invalid", {
        issues: [{ path: "actions.0.columnId", message: "Unknown column" }],
      }),
    );
    const onClose = open({
      id: "a1",
      name: "Move",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions: [{ type: "move_to_column", columnId: "c-deleted" }],
    });
    fireEvent.click(saveButton());
    expect(await screen.findByText("Unknown column")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("hides conditions for repository rules", () => {
    open({
      name: "",
      trigger: {
        kind: "event",
        event: "integration",
        integrationType: "github",
        eventType: "pr_merged",
      },
      conditions: [],
      actions: [{ type: "move_to_column", columnId: "c1" }],
    });
    expect(screen.queryByText("settings:automations.builder.if")).toBeNull();
    expect(screen.getByText("settings:automations.builder.then")).toBeTruthy();
  });

  it("prunes conditions and steps when switching to a repository trigger", async () => {
    open({
      name: "",
      trigger: { kind: "event", event: "task.created" },
      conditions: [{ type: "is_unassigned" }],
      actions: [
        { type: "move_to_column", columnId: "c1" },
        { type: "unassign" },
      ],
    });
    expect(screen.getByText("settings:automations.builder.if")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", {
        name: /^settings:automations.builder.triggerType/,
      }),
    );
    fireEvent.click(
      await screen.findByRole("option", {
        name: /settings:automations.triggers.repositoryEvent/,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByText("settings:automations.builder.if")).toBeNull(),
    );
    expect(
      screen.getAllByRole("button", {
        name: "settings:automations.builder.removeAction",
      }),
    ).toHaveLength(1);
  });

  it("moves focus into the sheet when it opens", async () => {
    open({
      name: "",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions: [{ type: "unassign" }],
    });
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );
  });

  it("reorders and removes steps", () => {
    open({
      name: "x",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions: [{ type: "unassign" }, { type: "clear_due_date" }],
    });
    const [, down] = screen.getAllByRole("button", {
      name: "settings:automations.builder.moveActionDown",
    });
    expect((down as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "settings:automations.builder.removeAction",
      })[0] as HTMLElement,
    );
    expect(
      screen.getAllByRole("button", {
        name: "settings:automations.builder.removeAction",
      }),
    ).toHaveLength(1);
  });
});
