import { create } from "zustand";
import type { PendingRun } from "./use-button-runner";

export type CardButtonRequest = {
  projectId: string;
  workspaceId: string;
  run: PendingRun;
};

type CardButtonRequestsStore = {
  request: CardButtonRequest | null;
  send: (request: CardButtonRequest) => void;
  clear: () => void;
};

// Hands a card button run from a short-lived menu (the task card's context
// menu) to the always-mounted run host, which owns the confirm dialog.
export const useCardButtonRequests = create<CardButtonRequestsStore>((set) => ({
  request: null,
  send: (request) => set({ request }),
  clear: () => set({ request: null }),
}));
