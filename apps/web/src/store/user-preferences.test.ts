import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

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

describe("user preferences migration", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("moves a stored core Gantt layout to the Gantt plugin when preferences load", async () => {
    localStorage.setItem(
      "user-preferences",
      JSON.stringify({
        state: { taskLayout: "gantt", viewMode: "list" },
        version: 0,
      }),
    );
    const { useUserPreferencesStore } = await import("./user-preferences");

    await useUserPreferencesStore.persist.rehydrate();

    const state = useUserPreferencesStore.getState();
    expect(state.taskLayout).toBe("plugin:gantt:timeline");
    expect(state.viewMode).toBe("list");
  });

  it("shows description and attachment icons by default", async () => {
    const { useUserPreferencesStore } = await import("./user-preferences");
    const state = useUserPreferencesStore.getState();

    expect(state.showDescriptionIcon).toBe(true);
    expect(state.showAttachmentIcon).toBe(true);
  });

  it("restores icon preferences on reset", async () => {
    const { useUserPreferencesStore } = await import("./user-preferences");
    const store = useUserPreferencesStore.getState();
    store.setShowDescriptionIcon(false);
    store.setShowAttachmentIcon(false);

    useUserPreferencesStore.getState().resetDisplayPreferences();

    const state = useUserPreferencesStore.getState();
    expect(state.showDescriptionIcon).toBe(true);
    expect(state.showAttachmentIcon).toBe(true);
  });
});
