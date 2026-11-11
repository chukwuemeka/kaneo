import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { markProjectSocketOpen } from "@/lib/project-socket-status";
import { useRunAutomation } from "./use-run-automation";

vi.mock("@/fetchers/automation/run-automation", () => ({
  default: vi.fn().mockResolvedValue({ status: "succeeded" }),
}));

function setup() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useRunAutomation("p1"), { wrapper });
  const keys = () => invalidate.mock.calls.map(([f]) => f?.queryKey);
  return { result, keys };
}

describe("useRunAutomation", () => {
  afterEach(() => markProjectSocketOpen("p1", false));

  it("leaves the board refetch to an open socket after a board run", async () => {
    markProjectSocketOpen("p1", true);
    const { result, keys } = setup();
    await act(() =>
      result.current.mutateAsync({ id: "b1", target: { taskIds: ["t1"] } }),
    );
    expect(keys()).not.toContainEqual(["tasks", "p1"]);
    expect(keys()).toContainEqual(["automation-runs", "p1"]);
  });

  it("refetches the board itself when the socket is down", async () => {
    const { result, keys } = setup();
    await act(() =>
      result.current.mutateAsync({ id: "b1", target: { taskIds: ["t1"] } }),
    );
    expect(keys()).toContainEqual(["tasks", "p1"]);
  });

  it("refreshes the task and its activity after a card run", async () => {
    const { result, keys } = setup();
    await act(() =>
      result.current.mutateAsync({ id: "b1", target: { taskId: "t1" } }),
    );
    expect(keys()).toContainEqual(["task", "t1"]);
    expect(keys()).toContainEqual(["activities", "t1"]);
  });
});
