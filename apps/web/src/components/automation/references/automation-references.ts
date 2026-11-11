import { createContext, useContext } from "react";

export type NamedOption = { id: string; name: string };

export type ReferenceMember = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

// A loaded reference list; `isLoading` lets sentences show "…" instead of
// "Missing column" while names are still on their way.
export type ReferenceList<T> = { items: T[]; isLoading: boolean };

export type AutomationScope = { projectId: string; workspaceId: string };

export const AutomationScopeContext = createContext<AutomationScope | null>(
  null,
);

// Pickers and sentences load the columns, labels, members, fields and
// channels they need for this project themselves, on first use. Wrap any
// automation UI (settings, task view, board header) in this provider.
export function useAutomationScope(): AutomationScope {
  const scope = useContext(AutomationScopeContext);
  // Failing loudly beats pickers that quietly load nothing.
  if (!scope) {
    throw new Error(
      "useAutomationScope must be used inside AutomationScopeContext.Provider",
    );
  }
  return scope;
}
