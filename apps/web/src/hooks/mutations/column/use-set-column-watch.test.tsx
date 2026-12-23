import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vite-plus/test";
import setColumnWatch from "@/fetchers/column/set-column-watch";
import { toast } from "@/lib/toast";
import { useSetColumnWatch } from "./use-set-column-watch";

vi.mock("@/fetchers/column/set-column-watch", () => ({ default: vi.fn() }));
vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn() } }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const board = {
  columns: [
    { id: "todo", columnId: "c1", tasks: [] },
    { id: "done", columnId: "c2", tasks: [], watching: true },
  ],
};

function setup() {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, ...renderHook(() => useSetColumnWatch(), { wrapper }) };
}

it("patches only that column's watching flag in the cached board", async () => {
  vi.mocked(setColumnWatch).mockResolvedValue({ watching: true } as never);
  const { client, result } = setup();
  client.setQueryData(["tasks", "p"], board);
  await act(() =>
    result.current.mutateAsync({
      projectId: "p",
      columnId: "c1",
      watching: true,
    }),
  );
  expect(setColumnWatch).toHaveBeenCalledWith("c1", true);
  const next = client.getQueryData<typeof board>(["tasks", "p"]);
  expect(
    next?.columns.map((c) => (c as { watching?: boolean }).watching),
  ).toEqual([true, true]);
});

it("shows an error toast and leaves the cache alone on failure", async () => {
  vi.mocked(setColumnWatch).mockRejectedValue(new Error("nope"));
  const { client, result } = setup();
  client.setQueryData(["tasks", "p"], board);
  await act(() =>
    result.current
      .mutateAsync({ projectId: "p", columnId: "c2", watching: false })
      .catch(() => {}),
  );
  expect(toast.error).toHaveBeenCalledWith("nope");
  expect(client.getQueryData(["tasks", "p"])).toEqual(board);
});
