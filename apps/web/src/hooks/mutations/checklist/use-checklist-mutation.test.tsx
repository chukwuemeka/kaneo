import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import type { Checklist } from "@/types/checklist";
import { updateItemPatch } from "./checklist-patches";
import useChecklistMutation from "./use-checklist-mutation";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn() } }));

const key = ["checklists", "t1"];
const item = (id: string, isCompleted = false) => ({
  id,
  checklistId: "c1",
  title: id,
  isCompleted,
  position: 0,
  completedAt: null,
  createdAt: "",
  updatedAt: "",
});
const lists = (a: boolean, b: boolean) =>
  [
    {
      id: "c1",
      taskId: "t1",
      title: "C",
      position: 0,
      createdAt: "",
      updatedAt: "",
      items: [item("a", a), item("b", b)],
    },
  ] as unknown as Checklist[];

function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(server: () => Checklist[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const fetchList = vi.fn(async () => server());
  client.setQueryData(key, lists(false, false));
  const pending: ReturnType<typeof deferred>[] = [];
  const mutationFn = vi.fn((_variables: ReturnType<typeof toggle>) => {
    const next = deferred();
    pending.push(next);
    return next.promise;
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => {
      // A mounted query, as in the section, so invalidation refetches.
      useQuery({ queryKey: key, queryFn: fetchList, staleTime: Infinity });
      return useChecklistMutation(mutationFn, updateItemPatch);
    },
    { wrapper },
  );
  return { client, result, pending, fetchList };
}

const toggle = (itemId: string) => ({
  taskId: "t1",
  checklistId: "c1",
  itemId,
  isCompleted: true,
});

describe("useChecklistMutation", () => {
  it("keeps both toggles when responses arrive out of order", async () => {
    const { client, result, pending, fetchList } = setup(() =>
      lists(true, true),
    );

    act(() => {
      result.current.mutate(toggle("a"));
      result.current.mutate(toggle("b"));
    });
    await waitFor(() => expect(pending).toHaveLength(2));
    expect(
      client
        .getQueryData<Checklist[]>(key)?.[0]
        ?.items.map((i) => i.isCompleted),
    ).toEqual([true, true]);

    // B answers first with a list that does not yet include A's change.
    await act(async () => pending[1]?.resolve(lists(false, true)));
    expect(fetchList).not.toHaveBeenCalled();
    expect(
      client
        .getQueryData<Checklist[]>(key)?.[0]
        ?.items.map((i) => i.isCompleted),
    ).toEqual([true, true]);

    await act(async () => pending[0]?.resolve(lists(true, false)));
    await waitFor(() => expect(fetchList).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        client
          .getQueryData<Checklist[]>(key)?.[0]
          ?.items.map((i) => i.isCompleted),
      ).toEqual([true, true]),
    );
  });

  it("restores the previous list when the only mutation fails", async () => {
    const { client, result, pending } = setup(() => lists(false, false));
    act(() => result.current.mutate(toggle("a")));
    await waitFor(() => expect(pending).toHaveLength(1));
    await act(async () => pending[0]?.reject(new Error("nope")));
    await waitFor(() =>
      expect(
        client
          .getQueryData<Checklist[]>(key)?.[0]
          ?.items.map((i) => i.isCompleted),
      ).toEqual([false, false]),
    );
  });
});
