import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vite-plus/test";
import sortColumn from "@/fetchers/column/sort-column";
import { useSortColumn } from "./use-sort-column";

vi.mock("@/fetchers/column/sort-column", () => ({ default: vi.fn() }));

const board = {
  columns: [
    {
      id: "c",
      slug: "todo",
      tasks: [
        { id: "a", position: 0, status: "todo" },
        { id: "b", position: 1, status: "todo" },
      ],
    },
  ],
  plannedTasks: [],
  archivedTasks: [],
};

function setup() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(() => useSortColumn(), { wrapper }) };
}

const vars = {
  projectId: "p",
  columnId: "c",
  by: "title" as const,
  direction: "asc" as const,
};

it("patches the cached board with the returned positions", async () => {
  vi.mocked(sortColumn).mockResolvedValue({
    tasks: [
      { id: "a", position: 1 },
      { id: "b", position: 0 },
    ],
  } as never);
  const { client, result } = setup();
  client.setQueryData(["tasks", "p"], board);
  await act(() => result.current.mutateAsync(vars));
  expect(sortColumn).toHaveBeenCalledWith("c", {
    by: "title",
    direction: "asc",
    fieldId: undefined,
  });
  const next = client.getQueryData<typeof board>(["tasks", "p"]);
  expect(next?.columns[0].tasks.map((t) => t.id)).toEqual(["b", "a"]);
});

it("invalidates the project board when it is not cached", async () => {
  vi.mocked(sortColumn).mockResolvedValue({ tasks: [] } as never);
  const { client, result } = setup();
  const spy = vi.spyOn(client, "invalidateQueries");
  await act(() => result.current.mutateAsync(vars));
  expect(spy).toHaveBeenCalledWith({ queryKey: ["tasks", "p"] });
});

it("leaves the cached board untouched when the sort fails", async () => {
  vi.mocked(sortColumn).mockRejectedValue(new Error("nope"));
  const { client, result } = setup();
  client.setQueryData(["tasks", "p"], board);
  await act(async () => {
    await result.current.mutateAsync(vars).catch(() => {});
  });
  expect(client.getQueryData(["tasks", "p"])).toBe(board);
  expect(result.current.isError).toBe(true);
});
