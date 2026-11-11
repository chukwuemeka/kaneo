import { createContext, useContext } from "react";
import type { ProjectColumn } from "@/components/project/columns/types";
import type { ReferenceLookup } from "../model/describe-automation";

export type NamedOption = { id: string; name: string };

export type ReferenceMember = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
};

export type ReferenceLabel = NamedOption & { color: string };

export type ReferenceField = NamedOption & { type: string };

export type AutomationReferences = {
  columns: ProjectColumn[];
  labels: ReferenceLabel[];
  members: ReferenceMember[];
  fields: ReferenceField[];
  channels: NamedOption[];
  // Repository providers connected to the project, e.g. "github".
  providers: string[];
  lookup: ReferenceLookup;
  isLoading: boolean;
};

const emptyReferences: AutomationReferences = {
  columns: [],
  labels: [],
  members: [],
  fields: [],
  channels: [],
  providers: [],
  lookup: () => undefined,
  isLoading: false,
};

export const AutomationReferencesContext =
  createContext<AutomationReferences>(emptyReferences);

// Pickers and sentences read the project's columns, labels, members, fields
// and channels from here, so callers load them once with
// useAutomationReferences and provide them.
export function useReferences() {
  return useContext(AutomationReferencesContext);
}
