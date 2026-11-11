import { create } from "zustand";

type RunningButtonsStore = {
  // Button running per scope: a task id for card buttons, or
  // `board:<projectId>` for board buttons.
  running: Record<string, string>;
  start: (scope: string, buttonId: string) => boolean;
  finish: (scope: string) => void;
};

// Shared so the task strip and the command palette can't run buttons on the
// same task at once.
export const useRunningButtons = create<RunningButtonsStore>((set, get) => ({
  running: {},
  start: (scope, buttonId) => {
    if (get().running[scope]) return false;
    set((state) => ({ running: { ...state.running, [scope]: buttonId } }));
    return true;
  },
  finish: (scope) =>
    set((state) => {
      const { [scope]: _, ...rest } = state.running;
      return { running: rest };
    }),
}));
