import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render as renderWithoutClient,
  screen,
} from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import type Task from "@/types/task";
import useBulkSelectionStore from "@/store/bulk-selection";
import TaskCard from "../kanban-board/task-card";
import TaskRow from "./task-row";

const testQueryClient = new QueryClient();
const render = (ui: ReactElement) =>
  renderWithoutClient(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={testQueryClient}>
        {children}
      </QueryClientProvider>
    ),
  });

const useExternalLinks = vi.fn((_taskId: string) => ({ data: [] }));
const useGetLabelsByTask = vi.fn((_taskId: string) => ({ data: [] }));
const { navigate } = vi.hoisted(() => ({
  navigate: vi.fn(),
}));

beforeEach(() => {
  prefs.current = { ...defaultPrefs };
  useBulkSelectionStore.setState(useBulkSelectionStore.getInitialState());
});

afterEach(() => {
  cleanup();
  interpolations.length = 0;
  vi.clearAllMocks();
});

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
}));

vi.mock("@/hooks/queries/external-link/use-external-links", () => ({
  default: function useMockExternalLinks(taskId: string) {
    return useExternalLinks(taskId);
  },
}));

vi.mock("@/hooks/queries/label/use-get-labels-by-task", () => ({
  default: function useMockTaskLabels(taskId: string) {
    return useGetLabelsByTask(taskId);
  },
}));

vi.mock("@/hooks/mutations/task/use-delete-task", () => ({
  useDeleteTask: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("@/hooks/queries/workspace/use-active-workspace", () => ({
  default: () => ({ data: { id: "workspace-1" } }),
}));

vi.mock(
  "@/hooks/queries/workspace-users/use-get-active-workspace-users",
  () => ({
    useGetActiveWorkspaceUsers: () => ({
      data: {
        members: [
          { userId: "u1", user: { name: "Ada Lovelace", image: null } },
        ],
      },
    }),
  }),
);

vi.mock(
  "../kanban-board/task-card-context-menu/task-card-context-menu-content",
  () => ({
    default: () => null,
  }),
);

vi.mock("@/hooks/queries/task/use-cached-project", () => {
  const state = { project: { id: "project-1", slug: "kan", columns: [] } };
  return {
    useCachedProject: (select?: (project: typeof state.project) => unknown) =>
      select ? select(state.project) : state.project,
  };
});

const defaultPrefs = {
  showAssignees: true,
  showMembers: true,
  showAttachmentIcon: true,
  showDescriptionIcon: true,
  showDueDates: true,
  showLabels: true,
  showPriority: true,
  showTaskNumbers: true,
};
const prefs = vi.hoisted(() => ({ current: {} as Record<string, boolean> }));

vi.mock("@/store/user-preferences", () => ({
  useUserPreferencesStore: (
    select?: (state: Record<string, boolean>) => unknown,
  ) => (select ? select(prefs.current) : prefs.current),
}));

const interpolations: Record<string, unknown>[] = [];

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (options) interpolations.push(options);
      return key;
    },
    i18n: { language: "en-US", resolvedLanguage: "en-US" },
  }),
  initReactI18next: { type: "3rdParty", init: vi.fn() },
}));

const task = {
  id: "task-1",
  title: "Row from payload",
  number: 7,
  description: null,
  status: "to-do",
  priority: null,
  startDate: null,
  dueDate: null,
  position: 1,
  createdAt: "2026-08-05T00:00:00.000Z",
  userId: null,
  assigneeId: null,
  assigneeName: null,
  projectId: "project-1",
  memberIds: ["u1"],
  labels: [],
  externalLinks: [],
} as Task;

it("renders member avatars on a list row", () => {
  render(<TaskRow task={task} projectSlug="kan" />);
  expect(screen.getByRole("group")).toHaveAttribute("title", "Ada Lovelace");
});

it("renders member avatars on a board card", () => {
  render(<TaskCard task={task} />);
  expect(screen.getByRole("group")).toHaveAttribute("title", "Ada Lovelace");
});

it("hides them when the preference is off", () => {
  prefs.current = { ...prefs.current, showMembers: false };
  render(<TaskRow task={task} projectSlug="kan" />);
  expect(screen.queryByRole("group")).toBeNull();
});
