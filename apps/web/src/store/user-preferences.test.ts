import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

describe("user preferences defaults", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetModules();
  });

  it("shows labels, priority and due dates on a fresh store", async () => {
    const { useUserPreferencesStore } = await import("./user-preferences");
    const state = useUserPreferencesStore.getState();

    expect(state.showLabels).toBe(true);
    expect(state.showPriority).toBe(true);
    expect(state.showDueDates).toBe(true);
  });
});
