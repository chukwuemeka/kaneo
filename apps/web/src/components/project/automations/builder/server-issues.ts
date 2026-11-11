import { HttpError } from "@/lib/http-error";

export type ServerIssues = {
  // Messages keyed by "name", "trigger", "conditions.N" or "actions.N".
  fields: Record<string, string>;
  // Shown above the footer when no field claims the error.
  general: string | null;
};

const FIELD_PATH = /^(name|trigger|(?:conditions|actions)\.\d+)/;

// Maps the API's 400 issues (paths such as "actions.1.columnId") onto the
// builder's rows, so the message shows next to the step it is about.
export function toServerIssues(error: unknown, fallback: string): ServerIssues {
  const fields: Record<string, string> = {};
  if (error instanceof HttpError && error.issues?.length) {
    const unmatched: string[] = [];
    for (const issue of error.issues) {
      const match = FIELD_PATH.exec(issue.path);
      if (match?.[1]) fields[match[1]] ??= issue.message;
      else unmatched.push(issue.message);
    }
    return {
      fields,
      general: unmatched.length ? unmatched.join(" ") : null,
    };
  }
  return {
    fields,
    general: error instanceof Error && error.message ? error.message : fallback,
  };
}
