import { formatDueDate, formatPriority } from "./format-template-values";

export type TemplateVariables = {
  task: {
    title: string;
    number: number | null;
    url: string;
    key: string | null;
    status: string;
    assignee: string | null;
    priority: string;
    dueDate: Date | null;
  };
  actor: { name: string };
};

const VARIABLES: Record<string, (vars: TemplateVariables) => string> = {
  "task.title": (vars) => vars.task.title,
  "task.number": (vars) =>
    vars.task.number === null ? "" : String(vars.task.number),
  "task.url": (vars) => vars.task.url,
  "task.key": (vars) => vars.task.key ?? "",
  "task.status": (vars) => vars.task.status,
  "task.assignee": (vars) => vars.task.assignee ?? "Unassigned",
  "task.priority": (vars) => formatPriority(vars.task.priority),
  "task.dueDate": (vars) => formatDueDate(vars.task.dueDate),
  "actor.name": (vars) => vars.actor.name,
};

const PLACEHOLDER = /\{\{\s*([a-z]+\.[a-z]+)\s*\}\}/gi;

/**
 * Replaces `{{task.title}}`-style placeholders. Unknown placeholders are left
 * as written. `escape` runs on each substituted value so callers can escape
 * per channel (HTML, Markdown, ...); the template text itself is trusted.
 */
export function renderTemplate(
  template: string,
  vars: TemplateVariables,
  escape: (value: string) => string = (value) => value,
): string {
  return template.replace(PLACEHOLDER, (placeholder, name: string) => {
    const resolve = VARIABLES[name];
    return resolve ? escape(resolve(vars)) : placeholder;
  });
}
