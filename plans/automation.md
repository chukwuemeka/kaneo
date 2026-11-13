# Automation work plan

Rules, card buttons, board buttons, and due-date commands for Kaneo.

Each workstream below is sized for one focused chat. Start a chat with:
"Read `plans/automation.md` and `AGENTS.md`, then do workstream **WS-n**."
Respect the dependencies: a workstream may start once everything it depends on has merged to `main`.

## Goal

Let a project define automations: **trigger → conditions → ordered actions**.

| Feature | Trigger kind |
|---|---|
| Rules | `event` (task created, moved, field changed, comment added, …) |
| Card buttons | `manual_card` (run on one task from the task view) |
| Board buttons | `manual_board` (run on a filtered set of tasks from the board header) |
| Due date commands | `due_relative` (N minutes/hours/days before or after a task's due date) |

All four share one model, one condition evaluator, and one action runner.

## Starting point (already in the repo)

- `apps/api/src/workflow-rule/`, `workflow_rule` table: integration event → move to column. This is the only automation today. Web: `apps/web/src/components/project/automations/automations-section.tsx`, plus fetchers and hooks under `workflow-rule/`.
- `apps/api/src/events/index.ts`: an in-process bus. `eventContext` carries `initiatorId`.
- `apps/api/src/scheduler/`: croner jobs, `leader-lock.ts`, `job_lease`, `due-date-reminders.ts`, and the `task_reminder_sent` ledger.
- Action targets that already exist:
  - task update and move (`task.moved`, `task.status_changed`)
  - `task/controllers/bulk-update-tasks.ts`
  - `task-relation` (`subtask`, `blocks`, `related`)
  - `custom-field` set value, `label`, and `time-entry` create
  - `notification`
  - chat plugins (`apps/api/src/plugins/*`)
  - generic webhook, and `admin/webhooks/validate-webhook-url.ts`
  - SMTP (`instance-settings`, `admin/system/probe-email.ts`)
- `column.is_final` marks "done" columns. `tasks.reordered` already drives live position updates.

## Decisions to lock in WS-0 before code

1. **Scope.** Rules are per project only (v1). Workspace-wide rules can come later.
2. **Who can manage rules.** Managing rules needs `project:update`. Running a button needs the button's own `run` check **and** each action re-checks the *runner's* permissions. A button must never escalate a viewer.
3. **Who rules run as.** Event and due rules run as a system actor with project-scoped rights. Activity shows "by rule *X* (triggered by *user*)".
4. **Loop guard.** `eventContext` gets `automationDepth` and `ruleChain`. Stop at depth 3 or on a rule already in the chain. Record the stop in the run log.
5. **Multi-instance.** Rules run only on the API instance that published the event. Never run them from the Redis/WebSocket fan-out. Due rules run under the scheduler leader lock.
6. **Execution.** Event rules run after the triggering transaction commits, asynchronously, so they never slow the original request. Manual buttons run synchronously and return a result summary.
7. **Failure.** An action failure stops the remaining actions of that run. The run is logged as `failed` with the step index. There is no retry for task actions. Outbound actions (webhook, chat, email) go through a queue with retry.
8. **Migration of `workflow_rule`.** Convert existing rows into automation rules (trigger `event: integration.*`, action `move_to_column`) with a data migration. Keep the old API routes as a thin shim for one release, then remove them.

## Data model (WS-1)

- **`automation`**
  - `id`, `project_id`, `name`, `kind` (`event | manual_card | manual_board | due_relative`), `enabled`, `position`
  - `trigger` (jsonb, discriminated by kind), `conditions` (jsonb), `actions` (jsonb array)
  - `created_by`, timestamps
  - Index on `(project_id, kind, enabled)`.
- **`automation_run`**
  - `id`, `automation_id`, `task_id` (nullable), `triggered_by_user_id` (nullable), `trigger_event`
  - `status` (`succeeded | failed | skipped | loop_stopped`), `step_results` (jsonb), `error`, timestamps
  - Pruning job keeps 30 days or N per automation.
- **`automation_due_fired`**
  - `automation_id`, `task_id`, `due_date_value`, unique on all three. Changing the due date re-arms the rule.
- **Zod schemas:** trigger, condition and action definitions live in `apps/api/src/automation/definition/`, one file per type. The same schemas validate stored jsonb on write.
- **Migration:** generate with `pnpm --filter @kaneo/api db:generate` and inspect the SQL. The data migration for `workflow_rule` uses the existing `data_migration` table pattern.

### v1 vocabulary

**Event triggers:**
- `task.created`
- `task.moved` (optional from/to column)
- `task.status_changed`
- `task.assignee_changed`
- `task.priority_changed`
- `task.due_date_changed`
- `task.label_assigned` / `task.label_unassigned`
- `comment.created`
- `task-relation.created` (subtask added)
- `integration.*` (the existing workflow-rule events)

**Conditions** (all ANDed in v1; one level of OR groups later):
- column is / is not
- column is final
- has / lacks label
- assignee is / is unassigned
- priority is
- due date is set / overdue / within N days
- custom field equals / is empty
- triggered by a specific user / not by an automation

**Actions:**

| Action | Reuses |
|---|---|
| `move_to_column` | task move controller |
| `set_assignee` / `unassign` | task update |
| `set_priority` | task update |
| `set_due_date` (absolute or relative: "+3d") / `clear_due_date` | task update |
| `add_label` / `remove_label` | label controllers |
| `set_custom_field` | custom-field set value |
| `create_subtask` (title template) | task create + task-relation |
| `create_linked_task` (relation type, target project) | task create + task-relation |
| `add_comment` (template) | comment create |
| `log_time` (duration, description) | time-entry create |
| `notify_members` (in-app; recipients: assignee, specific members, watchers) | notification |
| `send_email` (workspace members only, never arbitrary addresses) | SMTP |
| `post_to_channel` (project's configured Slack/Discord/Mattermost/Telegram integration, message template) | chat plugins |
| `call_webhook` (URL, signed, SSRF-validated) | `validate-webhook-url` + signed delivery |
| `sort_column` (board only; by due date, priority, custom number field, created) | `tasks.reordered` |
| `add_checklist` | **deferred to WS-11**, needs a checklist model |

**Templates:** a minimal `{{task.title}}`, `{{task.number}}`, `{{task.url}}`, `{{actor.name}}` substitution. There is no logic in templates. Escape output per channel.

## Workstreams

### WS-0 — Product and UX design

**Depends on:** nothing. Can run in parallel with WS-1 (the schema may adjust).

**Deliverables:**
- A short design doc: decisions 1–8 confirmed or changed.
- Wireframes for:
  - the **automation list** in project settings (replacing `automations-section.tsx` contents), with tabs Rules / Card buttons / Board buttons / Due date
  - the **sentence-style rule builder** ("When … if … then …")
  - the **card button strip** in task detail
  - the **board header menu**
  - the **run log** drawer
  - the toast and confirm patterns
- Starter templates list (for example "Moved to Done → unassign", "Due in 2 days → notify assignee").
- Mobile stance (proposed: run card buttons only).

**Done when:** the design is agreed and the copy is drafted for i18n keys.

### WS-1 — Data model and definitions

**Depends on:** nothing.

**Scope:**
- Tables above in `apps/api/src/database/schema.ts` and `relations.ts`, with a migration.
- Zod definitions for every trigger, condition and action in v1, one file each, plus a registry.
- Pure helpers:
  - `evaluateConditions(task, conditions)`
  - `renderTemplate`
  - `resolveRelativeDate`
- Tests beside each helper.

**Done when:** the migration is reviewed, `pnpm --filter @kaneo/api typecheck` passes, and the helper tests pass.

### WS-2 — Action runner

**Depends on:** WS-1.

**Scope:**
- `apps/api/src/automation/run/`:
  - `runAutomation(automation, { task | taskIds, actor, trigger })`
  - one executor file per action, calling existing controllers (not duplicating SQL), so `publishEvent`, activity and integrations fire as they do for a user change
- Loop guard via `eventContext`.
- Per-action permission check against the actor.
- Writes to `automation_run`.
- Activity entries attribute the change to the rule.
- Excludes outbound actions (WS-6) and `sort_column` (WS-5).

**Done when:** each executor has a focused test, and an integration test in `tests/api-integration` runs a multi-step automation on a real database and asserts the events emitted.

### WS-3 — Automation CRUD API, MCP and workflow-rule migration

**Depends on:** WS-1. Can run in parallel with WS-2.

**Scope:**
- `apps/api/src/automation/` routes using `createRoute`:
  - list, get, create, update, delete, reorder and enable/disable automations
  - list runs
- `requireWorkspacePermission({ project: ["update"] })` for writes and `read` for reads. Add `workspaceAccess.fromAutomation`.
- Validation rejects references to columns, labels, fields or members from another project or workspace.
- Data migration from `workflow_rule`. Reimplement the old routes on top of the new model.
- `pnpm openapi:check:fix`.
- MCP tools in `packages/mcp`: list automations, run a card button.

**Done when:**
- Integration tests cover authorization (cross-workspace IDs rejected) and the migration of existing rules.
- `openapi.json` is updated.

### WS-4 — Event-triggered rules

**Depends on:** WS-2 and WS-3.

**Scope:**
- One subscriber (`apps/api/src/automation/subscribe.ts`) for the v1 event list.
- Loads enabled `event` automations per project, using a per-project cache invalidated on automation change.
- Evaluates trigger filters and conditions, then queues the run after commit.
- Confirm the payloads of the events in use carry `projectId` and `taskId`. Add missing fields at the publisher, not in the subscriber. `task.assignee_changed` may need adding.
- Ensures runs never start from the Redis fan-out path.

**Done when:**
- An integration test proves: move to final column → actions run once.
- A loop of two rules stops with `loop_stopped`.
- Event-driven runs do not add latency to the original request (measured or asserted async).

### WS-5 — Manual buttons API (card and board) and sort action

**Depends on:** WS-2 and WS-3.

**Scope:**
- `POST /automation/{id}/run`:
  - `manual_card` takes `taskId`
  - `manual_board` takes an optional filter (column, label, assignee) or `taskIds`
  - returns the run summary
- Board runs use `bulk-update-tasks` and a single transaction where possible, emitting batched events and not one WebSocket message per card.
- `sort_column` action: rewrite `task.position` per column and publish `tasks.reordered`.
- Rate limit board runs per project.

**Done when:**
- Integration tests cover a viewer denied a run with update actions, a 500-task board run staying within one transaction, and correct sort order.

### WS-6 — Outbound actions (email, chat, webhook)

**Depends on:** WS-2.

**Scope:**
- `send_email`: only to members of the workspace. Reuse the existing mailer; no-op with a run warning when SMTP is not configured.
- `post_to_channel`: uses the project's existing integration config. Add a template message path to each chat plugin's client.
- `call_webhook`: SSRF validation via `validate-webhook-url.ts`, HMAC signature, timeout. Queue deliveries with retry, reusing the instance-webhook delivery pattern. A new `automation_webhook_delivery` table is acceptable if sharing is awkward.
- Payloads include only fields the rule's project is allowed to expose. Never secrets.

**Done when:** tests cover SSRF rejection, signature, retry, and "no SMTP" behaviour. Docs mention required configuration.

### WS-7 — Due-date commands

**Depends on:** WS-2 and WS-3.

**Scope:**
- A new cron job `scheduler/automation-due-triggers.ts` under the leader lock, modelled on `due-date-reminders.ts`, using `reminder-timing.ts` conventions for day-start due dates.
- Windowed indexed query, `automation_due_fired` ledger, batch limit per tick.
- Skips archived workspaces (`workspaceIsActive`).
- Optional, if time allows: an `idle_for` trigger ("no update in N days") on the same job.

**Done when:**
- Tests cover fire-once, re-arm after a due date change, and no fire for tasks in final columns when the condition says so.
- A single instance without Redis works.

### WS-8 — Web: automation list and rule builder

**Depends on:** WS-0 and WS-3. Can begin against the OpenAPI types before WS-4.

**Scope:**
- Replace `components/project/automations/` with a folder of small components (one per file):
  - list with tabs
  - enable toggle
  - reorder
  - sentence builder with trigger, condition and action pickers, reusing the existing column, label, member, custom-field and date pickers
  - validation and empty states
  - starter templates
  - run log drawer
- Fetchers in `apps/web/src/fetchers/automation/` and TanStack Query hooks under `hooks/queries|mutations/automation/`. Remove the `workflow-rule` fetchers and hooks once the shim is gone.
- Update `lib/evict-workspace-cache.ts`.
- Add all copy to `i18n/en-US.json`.

**Done when:** create, edit, disable and delete flows work in a real browser, accessibility (keyboard, labels) is checked, and the web typecheck and tests pass.

### WS-9 — Web: card buttons, board buttons and run feedback

**Depends on:** WS-5 and WS-8. Some UI can stub earlier.

**Scope:**
- Button strip in task detail.
- Board header menu entry for board buttons.
- Confirm dialog for buttons with destructive steps.
- Toast with a run summary and failures.
- "Changed by rule X" rendering in the activity feed.
- Cache updates: rely on the existing event → WebSocket → cache path. Verify that bulk changes arrive as batched updates and the board does not re-render every card.

**Done when:** a browser check of a card button and a board sort on a busy board shows the board stays responsive. Tests are beside the components.

### WS-10 — Mobile, docs and Helm

**Depends on:** WS-5 (mobile), and all API workstreams (docs).

**Scope:**
- `apps/mobile`: list and run card buttons in task detail (see `apps/mobile/AGENTS.md`).
- `apps/docs`: an automation guide, the v1 vocabulary, permissions, the webhook signature, SMTP requirements, and migration notes for existing workflow rules.
- Helm and Docker need nothing new. Confirm and note it.

**Done when:** the mobile typecheck passes, docs build, and the upgrade notes are written.

### WS-11 — Checklists (optional, separate feature)

**Depends on:** nothing for the model itself. The automation part depends on WS-2.

**Scope:**
- `task_checklist` and `task_checklist_item` tables, API, events, web UI in task detail, MCP, and mobile read.
- Then the `add_checklist` action and a "checklist complete" condition and trigger.
- This is a product feature in its own right. Ship it independently.

## Sequencing

```
WS-0 (design) ─────────────────────────────┐
WS-1 (model) ──┬─ WS-2 (runner) ─┬─ WS-4 (event rules)
               │                 ├─ WS-5 (buttons API) ─┐
               │                 ├─ WS-6 (outbound)     │
               │                 └─ WS-7 (due dates)    │
               └─ WS-3 (CRUD/MCP/migration) ─ WS-8 (web builder) ─ WS-9 (web buttons)
                                                              └─ WS-10 (mobile/docs)
WS-11 (checklists) — independent
```

- **Parallel after WS-1:** WS-2 and WS-3.
- **Parallel after WS-2 and WS-3:** WS-4, WS-5, WS-6 and WS-7. They touch different folders and each owns its own executor or job files.
- **Shared files** need care:
  - the action registry (WS-1 owns it)
  - `schema.ts` (only WS-1 and WS-6 or WS-11 add tables, and they don't run at the same time)
  - `en-US.json`

## Rules for every workstream

- Follow `AGENTS.md`:
  - thin handlers, controllers hold behavior
  - one concern per file
  - Zod plus OpenAPI kept accurate
  - `publishEvent` for anything live
  - Redis optional
- Never leak data across workspaces through rules, runs, templates, webhooks or MCP.
- Verify with focused tests plus the package typecheck. Use integration tests for authorization, Postgres and migrations. Report what ran.
- Don't commit, push or open a PR unless the person driving that chat asks.

## Out of scope for v1

- Cross-project or workspace-wide rules.
- OR/nested condition groups.
- Scripting or custom code actions.
- Third-party triggers beyond existing integration events.
- Automation usage quotas or billing.
