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
import { AutomationScopeContext } from "@/components/automation/references/automation-references";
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
  useReferenceColumns: (_enabled?: boolean, projectId?: string) => ({
    items: projectId
      ? [
          {
            id: "c9",
            name: "Review",
            slug: "review",
            isFinal: false,
            icon: null,
          },
        ]
      : [],
    isLoading: false,
  }),
}));
vi.mock("@/components/automation/references/use-reference-projects", () => ({
  useReferenceProjects: () => ({
    items: [{ id: "p2", name: "Beta", icon: "Layout" }],
    isLoading: false,
  }),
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
    <AutomationScopeContext.Provider
      value={{ projectId: "p1", workspaceId: "w1" }}
    >
      <AutomationBuilderSheet
        projectId="p1"
        draft={draft}
        draftKey="1"
        onClose={onClose}
      />
    </AutomationScopeContext.Provider>,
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

  describe("move to another project", () => {
    const PROJECT = /^settings:automations\.references\.project/;
    const COLUMN = /^settings:automations\.references\.column/;
    const moveRule = (
      actions: AutomationDraft["actions"],
    ): AutomationDraft => ({
      id: "a1",
      name: "Move",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions,
    });
    const pick = async (trigger: RegExp, option: string) => {
      fireEvent.click(screen.getByRole("button", { name: trigger }));
      fireEvent.click(await screen.findByRole("option", { name: option }));
    };
    const savedActions = () =>
      (m.save.mock.calls[0] as [{ data: { actions: unknown[] } }])[0].data
        .actions;

    it("shows the project picker, then the column picker once chosen", async () => {
      open(moveRule([{ type: "unassign" }]));
      fireEvent.click(
        screen.getByRole("button", {
          name: "settings:automations.builder.addAction",
        }),
      );
      fireEvent.click(
        await screen.findByRole("option", {
          name: "settings:automations.actions.moveToProject",
        }),
      );
      expect(screen.getByRole("button", { name: PROJECT })).toBeTruthy();
      expect(screen.queryByRole("button", { name: COLUMN })).toBeNull();
      await pick(PROJECT, "Beta");
      expect(screen.getByRole("button", { name: COLUMN })).toBeTruthy();
    });

    it("clears the column when the project changes", async () => {
      m.save.mockResolvedValue({});
      open(
        moveRule([
          {
            type: "move_to_project",
            targetProjectId: "p2",
            targetColumnId: "c9",
          },
        ]),
      );
      await pick(PROJECT, "Beta");
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedActions()).toEqual([
        { type: "move_to_project", targetProjectId: "p2" },
      ]);
    });

    it("replaces the add-action picker with a note after a move", () => {
      open(moveRule([{ type: "move_to_project", targetProjectId: "p2" }]));
      expect(
        screen.queryByRole("button", {
          name: "settings:automations.builder.addAction",
        }),
      ).toBeNull();
      expect(
        screen.getByText("settings:automations.builder.moveIsLast"),
      ).toBeTruthy();
    });

    it("blocks saving without a project", () => {
      open(moveRule([{ type: "move_to_project", targetProjectId: "" }]));
      expect(screen.getByText(`${V}.pickProject`)).toBeTruthy();
      expect(saveButton().disabled).toBe(true);
      fireEvent.click(saveButton());
      expect(m.save).not.toHaveBeenCalled();
    });

    it("round-trips a saved move unchanged", async () => {
      m.save.mockResolvedValue({});
      open(
        moveRule([
          {
            type: "move_to_project",
            targetProjectId: "p2",
            targetColumnId: "c9",
          },
        ]),
      );
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedActions()).toEqual([
        {
          type: "move_to_project",
          targetProjectId: "p2",
          targetColumnId: "c9",
        },
      ]);
    });

    it("omits targetColumnId when 'same column' is chosen", async () => {
      m.save.mockResolvedValue({});
      open(
        moveRule([
          {
            type: "move_to_project",
            targetProjectId: "p2",
            targetColumnId: "c9",
          },
        ]),
      );
      await pick(COLUMN, "settings:automations.actions.sameColumnIfExists");
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      const [action] = savedActions() as Record<string, unknown>[];
      expect(action).toEqual({
        type: "move_to_project",
        targetProjectId: "p2",
      });
      // undefined is dropped when the request body is serialized.
      expect(JSON.parse(JSON.stringify(action))).not.toHaveProperty(
        "targetColumnId",
      );
    });
  });
  describe("copy to project", () => {
    const PROJECT = /^settings:automations\.references\.project/;
    const COLUMN = /^settings:automations\.references\.column/;
    const copyRule = (
      actions: AutomationDraft["actions"],
    ): AutomationDraft => ({
      id: "a1",
      name: "Copy",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions,
    });
    const pick = async (trigger: RegExp, option: string) => {
      fireEvent.click(screen.getByRole("button", { name: trigger }));
      fireEvent.click(await screen.findByRole("option", { name: option }));
    };
    const savedActions = () =>
      (m.save.mock.calls[0] as [{ data: { actions: unknown[] } }])[0].data
        .actions;

    it("is offered, with a project picker and no column until a project is chosen", async () => {
      open(copyRule([{ type: "unassign" }]));
      fireEvent.click(
        screen.getByRole("button", {
          name: "settings:automations.builder.addAction",
        }),
      );
      fireEvent.click(
        await screen.findByRole("option", {
          name: "settings:automations.actions.copyToProject",
        }),
      );
      expect(screen.getByRole("button", { name: PROJECT })).toBeTruthy();
      expect(screen.queryByRole("button", { name: COLUMN })).toBeNull();
    });

    it("saves the chosen project and column ids", async () => {
      m.save.mockResolvedValue({});
      open(copyRule([{ type: "copy_to_project", projectId: "" }]));
      await pick(PROJECT, "Beta");
      await pick(COLUMN, "Review");
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedActions()).toEqual([
        { type: "copy_to_project", projectId: "p2", columnId: "c9" },
      ]);
    });

    it("clears the column when the project changes", async () => {
      m.save.mockResolvedValue({});
      open(
        copyRule([
          { type: "copy_to_project", projectId: "p2", columnId: "c9" },
        ]),
      );
      await pick(PROJECT, "Beta");
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedActions()).toEqual([
        { type: "copy_to_project", projectId: "p2" },
      ]);
    });

    it("blocks saving without a project", () => {
      open(copyRule([{ type: "copy_to_project", projectId: "" }]));
      expect(saveButton().disabled).toBe(true);
    });
  });
  describe("linked task project", () => {
    const PROJECT = /^settings:automations.references.project/;
    const THIS = "settings:automations.actions.thisProject";
    const linkedRule = (targetProjectId?: string): AutomationDraft => ({
      id: "a1",
      name: "Linked",
      trigger: { kind: "event", event: "task.created" },
      conditions: [],
      actions: [
        {
          type: "create_linked_task",
          titleTemplate: "Follow up",
          relationType: "related",
          targetProjectId,
        },
      ],
    });
    const pick = async (option: string) => {
      fireEvent.click(screen.getByRole("button", { name: PROJECT }));
      fireEvent.click(await screen.findByRole("option", { name: option }));
    };
    const savedAction = () =>
      (m.save.mock.calls[0] as [{ data: { actions: unknown[] } }])[0].data
        .actions[0] as Record<string, unknown>;

    it("saves the chosen project", async () => {
      m.save.mockResolvedValue({});
      open(linkedRule());
      await pick("Beta");
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedAction().targetProjectId).toBe("p2");
    });

    it("omits the project when 'this project' is chosen", async () => {
      m.save.mockResolvedValue({});
      open(linkedRule("p2"));
      await pick(THIS);
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(JSON.parse(JSON.stringify(savedAction()))).not.toHaveProperty(
        "targetProjectId",
      );
    });

    it("shows 'this project' for older rules and saves without the field", async () => {
      m.save.mockResolvedValue({});
      open(linkedRule());
      expect(
        screen.getByRole("button", { name: PROJECT }).textContent,
      ).toContain(THIS);
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(JSON.parse(JSON.stringify(savedAction()))).not.toHaveProperty(
        "targetProjectId",
      );
    });
  });

  describe("project change trigger", () => {
    const TRIGGER = /^settings:automations.builder.triggerType/;
    const DIRECTION = /^settings:automations.builder.moveDirection/;
    const PROJECT = /^settings:automations.references.project/;
    const ANY = "settings:automations.builder.anyProject";
    const comment = { type: "add_comment", template: "Hi" } as const;
    const rule = (
      trigger: AutomationDraft["trigger"],
      actions: AutomationDraft["actions"] = [comment],
    ): AutomationDraft => ({
      id: "a1",
      name: "Moved",
      trigger,
      conditions: [],
      actions,
    });
    const pick = async (button: RegExp, option: string) => {
      fireEvent.click(screen.getByRole("button", { name: button }));
      fireEvent.click(await screen.findByRole("option", { name: option }));
    };
    const savedTrigger = () =>
      (m.save.mock.calls[0] as [{ data: { trigger: unknown } }])[0].data
        .trigger;

    it("shows the direction and project pickers with defaults", async () => {
      open(rule({ kind: "event", event: "task.created" }));
      await pick(TRIGGER, "settings:automations.triggers.projectChanged");
      expect(
        screen.getByRole("button", { name: DIRECTION }).textContent,
      ).toContain("settings:automations.triggers.directions.arrived");
      expect(
        screen.getByRole("button", { name: PROJECT }).textContent,
      ).toContain(ANY);
    });

    it("saves the chosen project and direction", async () => {
      m.save.mockResolvedValue({});
      open(
        rule({
          kind: "event",
          event: "task.project_changed",
          direction: "arrived",
        }),
      );
      await pick(PROJECT, "Beta");
      await pick(DIRECTION, "settings:automations.triggers.directions.left");
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedTrigger()).toEqual({
        kind: "event",
        event: "task.project_changed",
        direction: "left",
        otherProjectId: "p2",
      });
    });

    it("leaves otherProjectId out for 'any other project'", async () => {
      m.save.mockResolvedValue({});
      open(
        rule({
          kind: "event",
          event: "task.project_changed",
          direction: "arrived",
          otherProjectId: "p2",
        }),
      );
      await pick(PROJECT, ANY);
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(JSON.parse(JSON.stringify(savedTrigger()))).toEqual({
        kind: "event",
        event: "task.project_changed",
        direction: "arrived",
      });
    });

    it("flags steps that cannot run after leaving and blocks saving", async () => {
      open(
        rule(
          {
            kind: "event",
            event: "task.project_changed",
            direction: "arrived",
          },
          [{ type: "move_to_column", columnId: "c1" }],
        ),
      );
      await pick(DIRECTION, "settings:automations.triggers.directions.left");
      expect(await screen.findByText(`${V}.notAfterLeaving`)).toBeTruthy();
      fireEvent.click(saveButton());
      expect(m.save).not.toHaveBeenCalled();
    });

    it("round-trips a saved rule unchanged", async () => {
      m.save.mockResolvedValue({});
      const trigger = {
        kind: "event",
        event: "task.project_changed",
        direction: "left",
        otherProjectId: "p2",
      } as const;
      open(rule(trigger));
      fireEvent.click(saveButton());
      await waitFor(() => expect(m.save).toHaveBeenCalled());
      expect(savedTrigger()).toEqual(trigger);
    });
  });
});
