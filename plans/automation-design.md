# Automation — product and UX design (WS-0)

Companion to `plans/automation.md`. This doc locks decisions 1–8, shows the screens, and drafts copy. No code.

Design rules applied throughout:

- **One sentence per automation.** Every automation is read and edited as "When … if … then …". No canvas, no flowchart.
- **Reuse existing pickers.** Columns (`task-move-popover` / `column-option-label`), labels (`task-labels-popover`), members (`task-assignee-popover`), priority (`task-priority-popover`), dates (`task-due-date-picker`), custom fields (`components/task/custom-fields`). Shell components come from `components/ui` (`tabs`, `switch`, `menu`, `popover`, `combobox`, `sheet`, `alert-dialog`, `empty`, `toast`, `badge`).
- **Show only what applies.** A picker lists only the options valid for the chosen trigger (for example, `sort_column` appears only for board buttons).
- **Fast boards.** Nothing on the board loads automation data except the header menu, which loads it lazily on first open.

---

## 1. Decisions 1–8

| # | Decision | Verdict | Rationale |
|---|---|---|---|
| 1 | Rules are per project only | **Confirmed** | Matches where columns, labels and fields live. Workspace rules would need cross-project reference resolution. |
| 2 | Manage = `project:update`; run = button check + per-action runner check | **Amended** | Keep both checks, and make the run check concrete: a button is **shown** to anyone who can read the project, but is **enabled** only if the runner passes every action's check. The API stays authoritative (the UI hint is a convenience). Buttons the runner can't run show a disabled state with a tooltip, so viewers aren't confused by a button that fails. The list endpoint returns `canRun` per button so the client doesn't re-implement permission logic. |
| 3 | Event and due rules run as a project-scoped system actor | **Confirmed, clarified** | Card and board buttons run **as the clicking user** (their permissions, their name in activity, with "via *button X*"). Only event and due rules use the system actor. Activity copy: "*Rule X* moved this to Done · triggered by *Ada*". For due rules there is no triggering user: "*Rule X* … · due date". |
| 4 | Loop guard: depth 3 or repeated rule in chain → `loop_stopped` | **Confirmed** | Depth 3 covers real chains (move → label → notify). Logged so users can find the loop from the run log. |
| 5 | Rules run only on the publishing instance; due rules under the leader lock | **Confirmed, with a noted risk** | Correct and Redis-free. Risk: an in-process post-commit queue loses pending runs if the instance crashes. Accept for v1 and say so in docs; no durable queue for task actions. |
| 6 | Event rules async after commit; buttons synchronous | **Amended** | Board buttons stay synchronous but are **capped at 500 matching tasks**. Above the cap the API rejects with a clear error and the UI tells the user to narrow the filter. This keeps one transaction and a single response without a background-job UI. |
| 7 | Failure stops the run, logged with step index; outbound actions queued with retry | **Amended** | Add: event and due rules whose conditions don't match are **not logged** (that would flood the log on every card move). `skipped` is used only when a manual button's conditions don't match the task (the user should see why nothing happened). Outbound retries show as one run whose step result moves from `queued` to `delivered`/`failed`. |
| 8 | Migrate `workflow_rule` into automations; shim old routes one release | **Confirmed** | Migrated rows appear in the Rules tab as ordinary rules named "*Pull request merged (GitHub) → Done*". The current per-provider cards go away. If a project has no connected repository, integration triggers are hidden from the trigger picker but existing migrated rules still show, with a "Repository disconnected" badge. |

### Schema notes for WS-1 (suggestions, not blockers)

- No `confirm` column is needed: the UI asks for confirmation when a button contains a **destructive** action (`unassign`, `remove_label`, `clear_due_date`, `move_to_column` into a final column, any board button touching > 1 task). Derive it from the actions.
- Optional `automation.description` (short text) is **not** needed in v1; the sentence is the description.
- `automation_run.status` keeps `skipped` (manual buttons only, per decision 7).
- `automation_run` should store `task_count` for board runs, so the log can say "Ran on 42 tasks" without unpacking `step_results`.

---

## 2. Wireframes

### 2.1 Automation list (project settings → Automations)

Replaces the contents of `automations-section.tsx`. Tabs use `components/ui/tabs`; each tab shows a count.

```
Automations                                                    [ View run log ]
Automate routine changes in this project.

[ Rules 3 ]  [ Card buttons 2 ]  [ Board buttons 1 ]  [ Due date 1 ]
─────────────────────────────────────────────────────────────────────────────
 ⋮⋮  ● When a task is moved to Done, then unassign everyone           [on ] ⋯
 ⋮⋮  ● When a pull request is merged (GitHub), then move to Done      [on ] ⋯
 ⋮⋮  ○ When a comment is added, if priority is Urgent,                [off] ⋯
        then notify the assignee
         ⚠ Last run failed 2h ago
─────────────────────────────────────────────────────────────────────────────
 [ + New rule ]      [ Start from a template ▾ ]
```

- `⋮⋮` drag handle for reorder (also keyboard: focus row, `Alt+↑/↓`). Order matters only for rules sharing a trigger; the hint "Rules with the same trigger run top to bottom" sits under the tab.
- The row text **is** the sentence, generated from the definition (same renderer as the builder preview). Clicking it opens the builder.
- `⋯` menu: Edit · Duplicate · View runs · Delete.
- Failure badge appears only if the latest run failed.
- Read-only users (no `project:update`): no handle, no toggle, no `⋯`, no create buttons. Text: "You can view automations. Ask a project admin to change them."

Empty state per tab (`components/ui/empty`):

```
              No rules yet
   Rules change tasks for you when something happens.
       [ + New rule ]   [ Start from a template ]
```

Card buttons tab rows show the button label as a chip first: `[ ▶ Ship it ]  Move to Done, then add label Released`.
Due date tab rows read: `2 days before due, if not in a final column, then notify the assignee`.

### 2.2 Sentence builder

Opens in a `sheet` (right side, ~560px). Same component for all four kinds; only the "When" line changes.

```
New rule                                                              ✕
─────────────────────────────────────────────────────────────────────
Name    [ Unassign when done                         ]  (optional;
                                                       defaults to sentence)
WHEN    [ A task is moved ▾ ]  to [ Done ▾ ]  from [ any column ▾ ]

IF      [ Priority is ▾ ] [ Urgent ▾ ]                              ✕
        and [ Has label ▾ ] [ Bug ▾ ]                               ✕
        [ + Add condition ]

THEN    1  [ Unassign ▾ ]  [ everyone ▾ ]                       ↑ ↓ ✕
        2  [ Add comment ▾ ]                                    ↑ ↓ ✕
           ┌─────────────────────────────────────────────┐
           │ Closed by {{actor.name}}                    │  [ Insert ▾ ]
           └─────────────────────────────────────────────┘
        [ + Add action ]

Preview: When a task is moved to Done, if priority is Urgent and it has
the label Bug, then unassign everyone and add a comment.
─────────────────────────────────────────────────────────────────────
                                            [ Cancel ]  [ Save rule ]
```

- Each `[ … ▾ ]` is a `combobox` for the verb, then the **existing** picker for the value.
- Conditions are ANDed; the joiner "and" is static text (no OR in v1).
- `Insert ▾` adds a template variable (`Task title`, `Task number`, `Task link`, `Who triggered it`). Templates only for comment, subtask title, email, chat and webhook.
- Actions reorder with buttons (no drag inside the sheet — simpler and keyboard-friendly).
- Validation inline under the field: "Pick a column", "Add at least one action". Save is disabled until valid.
- If a referenced column, label, field or member is deleted later, the row shows "⚠ Missing column" in the sentence and the rule is auto-disabled by the API on next run (failed, logged).

"When" line per kind:

| Kind | When line |
|---|---|
| Rule | `WHEN [event ▾] [event filters]` |
| Card button | `BUTTON  Label [ Ship it ]   Icon [▶ ▾]` — then IF/THEN |
| Board button | `BUTTON  Label [ Sort by due ]  Runs on [ All tasks ▾ / Column ▾ / Label ▾ / Assignee ▾ ]` — then IF/THEN |
| Due date | `WHEN  [ 2 ] [ days ▾ ] [ before ▾ ] the due date` |

### 2.3 Card button strip (task detail)

Sits under the task title in `task-details-content`, above properties. Hidden when the project has no card buttons. Max 4 visible, rest under `More ▾`.

```
Fix login redirect                                         KAN-142
[ ▶ Ship it ]  [ ⚑ Escalate ]  [ ↻ Hand to QA ]  [ More ▾ ]
─────────────────────────────────────────────────────────────────
Status  In review     Assignee  Ada     Priority  High   ...
```

- While running: the clicked button shows a spinner and the strip is disabled (no double runs).
- Disabled button (runner lacks a permission): tooltip "You don't have permission to run every step of this button."
- Also exposed in the task card context menu ("Run button ▸") and the command palette for the open task.

### 2.4 Board header menu (board buttons)

One `menu` trigger in the board header next to filters. Loaded lazily on first open.

```
[ Filter ]  [ ⚡ Automate ▾ ]
            ┌──────────────────────────────┐
            │ Sort Done by due date        │
            │ Archive old Done tasks       │
            │ Clear due dates in Backlog   │
            ├──────────────────────────────┤
            │ Manage automations →         │   (project:update only)
            └──────────────────────────────┘
```

- Hidden entirely when there are no board buttons and the user can't manage automations.
- A board button runs on its saved scope, **intersected with the board's active filter** when one is set; the confirm dialog states the count.

### 2.5 Run log drawer

`sheet` from the right, opened from "View run log" (all automations) or `⋯ → View runs` (one automation, pre-filtered).

```
Run log                                                               ✕
[ All automations ▾ ]  [ Any status ▾ ]
─────────────────────────────────────────────────────────────────────
✓  Unassign when done          KAN-142   by Ada          2m ago
✕  Notify on urgent comment    KAN-98    by Ben          2h ago
   Step 2 of 2 failed: Assignee no longer in the workspace.
⟳  Escalate (button)           KAN-77    by Ada          3h ago
   Stopped: this would start a loop (Escalate → Triage → Escalate).
–  Ship it (button)            KAN-12    by Ben          1d ago
   Skipped: conditions didn't match (column is not In review).
✓  Sort Done by due date       42 tasks  by Ada          1d ago
─────────────────────────────────────────────────────────────────────
Runs are kept for 30 days.                              [ Load more ]
```

- Click a row to expand step results (one line per action, ✓/✕/queued).
- Task keys link to the task. Tasks the viewer can't see are shown as "a task" (no title leak).

### 2.6 Toast and confirm patterns

Toasts use `lib/toast`:

| Case | Toast |
|---|---|
| Card button succeeded | ✓ "Ship it ran" — action: **Undo** is *not* offered in v1 (no generic undo) |
| Board button succeeded | ✓ "Sort Done by due date ran on 42 tasks" |
| Partial failure | ✕ "Escalate stopped at step 2: Couldn't add the label." — action: **View run** |
| Skipped | ℹ "Ship it didn't run: conditions didn't match." |
| Over cap | ✕ "This button matches more than 500 tasks. Narrow the filter and try again." |
| Rule saved / toggled / deleted | short success; error uses existing `errorMessage()` pattern |

Confirm (`alert-dialog`) — only for destructive buttons or any board button on > 1 task:

```
Run "Clear due dates in Backlog"?
This will change 18 tasks:
  • Clear the due date
This can't be undone automatically.
                                    [ Cancel ]  [ Run on 18 tasks ]
```

Delete automation confirm: "Delete "*name*"? Its run history is deleted too." → [ Cancel ] [ Delete ].

Event rules never toast the triggering user; their effect shows through live updates and activity ("by rule *X*").

---

## 3. Starter templates

Shown from "Start from a template". Picking one opens the builder prefilled; values the project must supply (column, label) are left blank and highlighted. Templates are static client data.

| Tab | Template |
|---|---|
| Rules | Moved to a final column → unassign everyone |
| Rules | Moved to a final column → remove label *…* |
| Rules | Task created → assign to creator *(uses "who triggered it")* |
| Rules | Priority set to Urgent → notify project members *…* |
| Rules | Comment added and assignee is set → notify the assignee |
| Rules | Pull request merged → move to *final column* (only if a repository is connected) |
| Rules | Subtask added → move parent to *In progress* |
| Card buttons | "Start" → move to *In progress*, assign to me |
| Card buttons | "Done" → move to *final column*, unassign |
| Card buttons | "Escalate" → set priority Urgent, add label *…*, notify *…* |
| Board buttons | Sort *column* by due date |
| Board buttons | Sort *column* by priority |
| Due date | Due in 2 days → notify the assignee |
| Due date | 1 day overdue and not in a final column → set priority High, add comment |
| Due date | Due today → post to the project's chat channel |

"Assign to me" requires an `actor` value for `set_assignee` (assignee = the runner). **WS-1: please include `{ kind: "actor" }` as an assignee target.**

---

## 4. Mobile stance

**Confirmed: run card buttons only.**

- Task detail on mobile shows the same strip (horizontal scroll), with the same confirm for destructive buttons and a native toast/snackbar for results.
- No list, builder, board buttons, or run log on mobile in v1. Board buttons need the board filter context and the 500-task cap, which suit desktop.
- Mobile copy lives under the existing `mobile` namespace; it reuses the same toast strings with `{{name}}` interpolation.

---

## 5. Draft en-US copy (proposed keys)

Conventions followed from `i18n/en-US.json`: camelCase nested keys, `{{var}}` interpolation, `<link>` tags for inline links, `_one`/`_other` plurals. Project settings copy under `settings.automations` (replacing `settings.workflowEditor` once the shim is removed); task-surface copy under `tasks.automationButtons`; activity under `activity.automation`.

```json
{
  "settings": {
    "automations": {
      "title": "Automations",
      "description": "Automate routine changes in this project.",
      "viewRunLog": "View run log",
      "readOnly": "You can view automations. Ask a project admin to change them.",
      "orderHint": "Rules with the same trigger run top to bottom.",
      "tabs": {
        "rules": "Rules",
        "cardButtons": "Card buttons",
        "boardButtons": "Board buttons",
        "dueDate": "Due date"
      },
      "create": {
        "rule": "New rule",
        "cardButton": "New card button",
        "boardButton": "New board button",
        "dueDate": "New due date rule",
        "fromTemplate": "Start from a template"
      },
      "empty": {
        "rulesTitle": "No rules yet",
        "rulesDescription": "Rules change tasks for you when something happens.",
        "cardButtonsTitle": "No card buttons yet",
        "cardButtonsDescription": "Card buttons run a set of steps on one task with a click.",
        "boardButtonsTitle": "No board buttons yet",
        "boardButtonsDescription": "Board buttons run steps on many tasks at once, like sorting a column.",
        "dueDateTitle": "No due date rules yet",
        "dueDateDescription": "Due date rules act before or after a task is due."
      },
      "row": {
        "enable": "Enable {{name}}",
        "dragHandle": "Reorder {{name}}",
        "menu": "Actions for {{name}}",
        "edit": "Edit",
        "duplicate": "Duplicate",
        "viewRuns": "View runs",
        "delete": "Delete",
        "lastRunFailed": "Last run failed {{time}}",
        "repositoryDisconnected": "Repository disconnected",
        "missingReference": "Missing {{thing}}"
      },
      "deleteDialog": {
        "title": "Delete \"{{name}}\"?",
        "description": "Its run history is deleted too.",
        "confirm": "Delete"
      },
      "toast": {
        "saved": "Automation saved",
        "enabled": "{{name}} turned on",
        "disabled": "{{name}} turned off",
        "deleted": "Automation deleted",
        "error": "Failed to update automation"
      },
      "builder": {
        "newTitle": {
          "event": "New rule",
          "manualCard": "New card button",
          "manualBoard": "New board button",
          "dueRelative": "New due date rule"
        },
        "editTitle": "Edit automation",
        "name": "Name",
        "namePlaceholder": "Defaults to the sentence below",
        "buttonLabel": "Label",
        "buttonIcon": "Icon",
        "when": "When",
        "if": "If",
        "then": "Then",
        "and": "and",
        "button": "Button",
        "runsOn": "Runs on",
        "addCondition": "Add condition",
        "addAction": "Add action",
        "removeCondition": "Remove condition",
        "removeAction": "Remove action",
        "moveActionUp": "Move step up",
        "moveActionDown": "Move step down",
        "insertVariable": "Insert",
        "preview": "Preview",
        "save": "Save",
        "cancel": "Cancel",
        "anyColumn": "any column",
        "validation": {
          "required": "Pick a value",
          "pickColumn": "Pick a column",
          "noActions": "Add at least one action",
          "labelRequired": "Give the button a label",
          "offsetRequired": "Enter how long before or after"
        }
      },
      "variables": {
        "taskTitle": "Task title",
        "taskNumber": "Task number",
        "taskUrl": "Task link",
        "actorName": "Who triggered it"
      },
      "triggers": {
        "taskCreated": "A task is created",
        "taskMoved": "A task is moved",
        "taskStatusChanged": "A task's status changes",
        "taskAssigneeChanged": "A task's assignee changes",
        "taskPriorityChanged": "A task's priority changes",
        "taskDueDateChanged": "A task's due date changes",
        "taskLabelAssigned": "A label is added",
        "taskLabelUnassigned": "A label is removed",
        "commentCreated": "A comment is added",
        "subtaskAdded": "A subtask is added",
        "integration": "{{event}} ({{provider}})",
        "movedTo": "to",
        "movedFrom": "from",
        "dueOffset_one": "{{count}} {{unit}} {{direction}} the due date",
        "dueOffset_other": "{{count}} {{unit}} {{direction}} the due date",
        "units": { "minutes": "minutes", "hours": "hours", "days": "days" },
        "before": "before",
        "after": "after"
      },
      "scope": {
        "allTasks": "All tasks",
        "column": "Tasks in a column",
        "label": "Tasks with a label",
        "assignee": "Tasks assigned to"
      },
      "conditions": {
        "columnIs": "Column is",
        "columnIsNot": "Column is not",
        "columnIsFinal": "Is in a final column",
        "notInFinalColumn": "Is not in a final column",
        "hasLabel": "Has label",
        "lacksLabel": "Doesn't have label",
        "assigneeIs": "Assignee is",
        "isUnassigned": "Is unassigned",
        "priorityIs": "Priority is",
        "dueDateSet": "Has a due date",
        "isOverdue": "Is overdue",
        "dueWithin": "Is due within {{count}} days",
        "customFieldEquals": "{{field}} is",
        "customFieldEmpty": "{{field}} is empty",
        "triggeredBy": "Triggered by",
        "notByAutomation": "Not triggered by an automation"
      },
      "actions": {
        "moveToColumn": "Move to",
        "setAssignee": "Assign to",
        "assignToActor": "me / whoever ran it",
        "unassign": "Unassign",
        "setPriority": "Set priority to",
        "setDueDate": "Set due date to",
        "clearDueDate": "Clear due date",
        "addLabel": "Add label",
        "removeLabel": "Remove label",
        "setCustomField": "Set {{field}} to",
        "createSubtask": "Create subtask",
        "createLinkedTask": "Create linked task",
        "addComment": "Add comment",
        "logTime": "Log time",
        "notifyMembers": "Notify",
        "sendEmail": "Send email to",
        "postToChannel": "Post to chat channel",
        "callWebhook": "Call webhook",
        "sortColumn": "Sort column",
        "sortBy": {
          "dueDate": "by due date",
          "priority": "by priority",
          "createdAt": "by date created",
          "customField": "by {{field}}"
        },
        "recipients": {
          "assignee": "the assignee",
          "watchers": "watchers",
          "members": "specific members"
        },
        "smtpMissing": "Email isn't configured on this instance, so this step will be skipped.",
        "noChannel": "Connect a chat integration to this project to use this step."
      },
      "sentence": {
        "when": "When {{trigger}}",
        "if": "if {{conditions}}",
        "then": "then {{actions}}",
        "joinAnd": "and"
      },
      "templates": {
        "title": "Start from a template",
        "doneUnassign": "Moved to a final column → unassign everyone",
        "doneRemoveLabel": "Moved to a final column → remove a label",
        "createdAssignCreator": "Task created → assign to creator",
        "urgentNotify": "Priority set to Urgent → notify members",
        "commentNotifyAssignee": "Comment added → notify the assignee",
        "prMergedMove": "Pull request merged → move to a final column",
        "subtaskMoveParent": "Subtask added → move parent to In progress",
        "buttonStart": "Start: move to In progress and assign to me",
        "buttonDone": "Done: move to a final column and unassign",
        "buttonEscalate": "Escalate: set Urgent, add a label, notify",
        "boardSortDue": "Sort a column by due date",
        "boardSortPriority": "Sort a column by priority",
        "dueSoonNotify": "Due in 2 days → notify the assignee",
        "overdueEscalate": "1 day overdue → set High and comment",
        "dueTodayChat": "Due today → post to chat"
      },
      "runLog": {
        "title": "Run log",
        "allAutomations": "All automations",
        "anyStatus": "Any status",
        "status": {
          "succeeded": "Succeeded",
          "failed": "Failed",
          "skipped": "Skipped",
          "loopStopped": "Stopped"
        },
        "byUser": "by {{name}}",
        "byDueDate": "due date",
        "taskCount_one": "{{count}} task",
        "taskCount_other": "{{count}} tasks",
        "hiddenTask": "a task",
        "stepFailed": "Step {{step}} of {{total}} failed: {{error}}",
        "loopStopped": "Stopped: this would start a loop ({{chain}}).",
        "skipped": "Skipped: conditions didn't match.",
        "stepQueued": "Queued",
        "stepDelivered": "Delivered",
        "retention": "Runs are kept for 30 days.",
        "loadMore": "Load more",
        "empty": "No runs yet."
      }
    }
  },
  "tasks": {
    "automationButtons": {
      "label": "Buttons",
      "more": "More",
      "noPermission": "You don't have permission to run every step of this button.",
      "boardMenu": "Automate",
      "manage": "Manage automations",
      "confirm": {
        "title": "Run \"{{name}}\"?",
        "description_one": "This will change {{count}} task:",
        "description_other": "This will change {{count}} tasks:",
        "irreversible": "This can't be undone automatically.",
        "run_one": "Run on {{count}} task",
        "run_other": "Run on {{count}} tasks",
        "runSingle": "Run"
      },
      "toast": {
        "succeeded": "{{name}} ran",
        "succeededBoard_one": "{{name}} ran on {{count}} task",
        "succeededBoard_other": "{{name}} ran on {{count}} tasks",
        "failed": "{{name}} stopped at step {{step}}: {{error}}",
        "skipped": "{{name}} didn't run: conditions didn't match.",
        "tooMany": "This button matches more than {{limit}} tasks. Narrow the filter and try again.",
        "viewRun": "View run"
      }
    }
  },
  "activity": {
    "automation": {
      "byRule": "{{rule}} {{change}} · triggered by {{user}}",
      "byRuleDue": "{{rule}} {{change}} · due date",
      "viaButton": "{{user}} {{change}} via {{button}}"
    }
  }
}
```

---

## 6. Resolved questions (agreed 2026-11-11)

1. **Board-button cap:** 500 tasks, synchronous, reject above. Agreed.
2. **Undo:** none in v1; a confirm dialog guards destructive buttons. Agreed.
3. **Button visibility:** buttons the runner can't fully run are shown disabled with a tooltip. Agreed.
4. **Board filter:** board buttons run on their saved scope intersected with the board's active filter. Agreed.
5. **Command palette and context-menu entries:** in v1. Card buttons appear in the task detail strip, the task card context menu and the command palette (decided 2026-11-11 after both were built).
