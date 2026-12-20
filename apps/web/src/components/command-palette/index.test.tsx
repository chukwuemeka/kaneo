import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import CommandPalette from "./index";

const m = vi.hoisted(() => ({
  navigate: vi.fn(),
  shortcuts: {} as Record<string, () => void>,
  workspace: { id: "workspace-1" } as { id: string } | undefined,
  location: { pathname: "/dashboard" } as {
    pathname: string;
    search?: Record<string, unknown>;
  },
  cardButtonArgs: [] as unknown[],
  runCardButton: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => m.location,
  useNavigate: () => m.navigate,
}));
vi.mock("@/lib/shortcuts/use-shortcut", () => ({
  useShortcut: (id: string, handler: () => void) => {
    m.shortcuts[id] = handler;
  },
}));
vi.mock("@/components/shortcuts/shortcut-keys", () => ({
  ShortcutKeys: () => null,
}));
vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: m.workspace }),
}));
vi.mock("@/hooks/queries/config/use-get-config", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/hooks/queries/project/use-get-project", () => ({
  default: () => ({ data: undefined }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));
vi.mock("@/components/automation/buttons/use-card-button-commands", () => ({
  useCardButtonCommands: (options: { taskId?: string; enabled: boolean }) => {
    m.cardButtonArgs.push(options);
    return {
      items:
        options.taskId && options.enabled
          ? [
              {
                value: "automation-button-b1",
                label: "Run button: Ship it",
                onRun: m.runCardButton,
              },
            ]
          : [],
      dialog: null,
    };
  },
}));
vi.mock("@/components/search-command-menu", () => ({ default: () => null }));
vi.mock("@/components/shared/modals/create-task-modal", () => ({
  default: () => null,
}));
vi.mock("@/components/shared/modals/create-workspace-modal", () => ({
  default: () => null,
}));
vi.mock("../shared/modals/create-project-modal", () => ({
  default: () => null,
}));

function openPalette() {
  render(<CommandPalette />);
  act(() => m.shortcuts.openCommandMenu());
}

describe("CommandPalette", () => {
  afterEach(() => {
    cleanup();
    m.navigate.mockReset();
    m.workspace = { id: "workspace-1" };
    m.location = { pathname: "/dashboard" };
    m.cardButtonArgs = [];
    m.runCardButton.mockReset();
  });

  it("offers the open task's card buttons", async () => {
    m.location = {
      pathname: "/dashboard/workspace/w/project/p1/board",
      search: { taskId: "t1" },
    };
    openPalette();

    fireEvent.click(await screen.findByText("Run button: Ship it"));

    expect(m.runCardButton).toHaveBeenCalled();
    expect(m.cardButtonArgs.at(-1)).toMatchObject({
      projectId: "p1",
      taskId: "t1",
    });
  });

  it("offers no card buttons without an open task", async () => {
    openPalette();
    await screen.findByText("navigation:commandPalette.members");
    expect(screen.queryByText("Run button: Ship it")).toBeNull();
  });

  it("opens the members page of the active workspace", async () => {
    openPalette();

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.members"),
    );

    expect(m.navigate).toHaveBeenCalledWith({
      to: "/dashboard/workspace/$workspaceId/members",
      params: { workspaceId: "workspace-1" },
    });
  });

  it("stays put without an active workspace", async () => {
    m.workspace = undefined;
    openPalette();

    fireEvent.click(
      await screen.findByText("navigation:commandPalette.members"),
    );

    expect(m.navigate).not.toHaveBeenCalled();
  });
});
