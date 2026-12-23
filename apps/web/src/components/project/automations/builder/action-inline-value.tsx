import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import type {
  AutomationAction,
  AutomationKind,
} from "@/fetchers/automation/types";
import type { Priority } from "@/components/automation/model/catalog";
import { ChannelPicker } from "@/components/automation/pickers/channel-picker";
import { ColumnPicker } from "@/components/automation/pickers/column-picker";
import { CustomFieldPicker } from "@/components/automation/pickers/custom-field-picker";
import { LabelPicker } from "@/components/automation/pickers/label-picker";
import { MemberPicker } from "@/components/automation/pickers/member-picker";
import { ProjectPicker } from "@/components/automation/pickers/project-picker";
import { OptionPicker } from "@/components/automation/pickers/option-picker";
import { PriorityPicker } from "@/components/automation/pickers/priority-picker";
import { AddMembersFields } from "./add-members-fields";
import { DueDateActionFields } from "./due-date-action-fields";
import { PlaceActionFields } from "./place-action-fields";
import { RecipientsFields } from "./recipients-fields";
import { SortActionFields } from "./sort-action-fields";

type ActionInlineValueProps = {
  kind: AutomationKind;
  commentTrigger?: boolean;
  action: AutomationAction;
  onChange: (action: AutomationAction) => void;
  invalid?: boolean;
  describedBy?: string;
};

const NS = "settings:automations";
const ACTOR = ":actor";

// Short values that sit on the step's line, after its verb.
export function ActionInlineValue({
  kind,
  commentTrigger,
  action,
  onChange,
  invalid,
  describedBy,
}: ActionInlineValueProps) {
  const { t } = useTranslation();
  const slot = { invalid, describedBy };

  switch (action.type) {
    case "move_to_column":
      return (
        <ColumnPicker
          value={[action.columnId]}
          onChange={([columnId = ""]) => onChange({ ...action, columnId })}
          {...slot}
        />
      );
    case "move_to_project":
      return (
        <>
          <ProjectPicker
            value={[action.targetProjectId]}
            onChange={([targetProjectId = ""]) =>
              onChange({
                ...action,
                targetProjectId,
                targetColumnId: undefined,
              })
            }
            {...slot}
          />
          {action.targetProjectId ? (
            <ColumnPicker
              projectId={action.targetProjectId}
              emptyOption={t(`${NS}.actions.sameColumnIfExists`)}
              value={[action.targetColumnId ?? ""]}
              onChange={([targetColumnId]) =>
                onChange({
                  ...action,
                  targetColumnId: targetColumnId || undefined,
                })
              }
            />
          ) : null}
        </>
      );
    case "copy_to_project":
      return (
        <>
          <ProjectPicker
            value={[action.projectId]}
            onChange={([projectId = ""]) =>
              onChange({ ...action, projectId, columnId: undefined })
            }
            {...slot}
          />
          {action.projectId ? (
            <ColumnPicker
              projectId={action.projectId}
              emptyOption={t(`${NS}.actions.firstColumnOfProject`)}
              value={[action.columnId ?? ""]}
              onChange={([columnId]) =>
                onChange({ ...action, columnId: columnId || undefined })
              }
            />
          ) : null}
        </>
      );
    case "set_assignee": {
      // Due-date rules have no actor to assign.
      const actorOption =
        kind === "due_relative"
          ? []
          : [
              {
                value: ACTOR,
                label: t(`${NS}.actions.assignToActor`),
                pinned: true,
              },
            ];
      if (action.assignee.kind === "actor") {
        return (
          <OptionPicker
            label={t(`${NS}.references.member`)}
            options={actorOption}
            value={[ACTOR]}
            onChange={() =>
              onChange({ ...action, assignee: { kind: "user", userId: "" } })
            }
          />
        );
      }
      return (
        <span className="flex items-center gap-1.5">
          <MemberPicker
            value={[action.assignee.userId]}
            onChange={([userId = ""]) =>
              onChange({ ...action, assignee: { kind: "user", userId } })
            }
            {...slot}
          />
          {actorOption.length ? (
            <OptionPicker
              label={t(`${NS}.actions.assignToActor`)}
              placeholder={t(`${NS}.actions.assignToActor`)}
              options={actorOption}
              value={[]}
              onChange={() =>
                onChange({ ...action, assignee: { kind: "actor" } })
              }
            />
          ) : null}
        </span>
      );
    }
    case "add_members":
      return (
        <AddMembersFields
          action={action}
          hideActor={kind === "due_relative"}
          onChange={onChange}
          {...slot}
        />
      );
    case "set_priority":
      return (
        <PriorityPicker
          value={[action.priority]}
          onChange={([priority]) =>
            priority && onChange({ ...action, priority: priority as Priority })
          }
        />
      );
    case "set_due_date":
      return (
        <DueDateActionFields action={action} onChange={onChange} {...slot} />
      );
    case "add_label":
    case "remove_label":
      return (
        <LabelPicker
          value={[action.labelId]}
          onChange={([labelId = ""]) => onChange({ ...action, labelId })}
          {...slot}
        />
      );
    case "set_custom_field":
      return (
        <>
          <CustomFieldPicker
            value={[action.fieldId]}
            onChange={([fieldId = ""]) => onChange({ ...action, fieldId })}
            {...slot}
          />
          <Input
            size="sm"
            className="w-40"
            maxLength={5000}
            aria-label={t(`${NS}.fields.value`)}
            placeholder={t(`${NS}.actions.emptyValue`)}
            value={action.value ?? ""}
            onChange={(event) =>
              onChange({ ...action, value: event.target.value || null })
            }
          />
        </>
      );
    case "create_linked_task":
      return (
        <>
          <OptionPicker
            label={t(`${NS}.fields.relation`)}
            options={(["related", "blocks"] as const).map((relation) => ({
              value: relation,
              label: t(`${NS}.actions.relations.${relation}`),
            }))}
            value={[action.relationType]}
            onChange={([relationType]) =>
              relationType &&
              onChange({
                ...action,
                relationType: relationType as "related" | "blocks",
              })
            }
          />
          <ProjectPicker
            emptyOption={t(`${NS}.actions.thisProject`)}
            value={[action.targetProjectId ?? ""]}
            onChange={([targetProjectId]) =>
              onChange({
                ...action,
                targetProjectId: targetProjectId || undefined,
              })
            }
          />
        </>
      );
    case "log_time":
      return (
        <Input
          type="number"
          min={1}
          max={1440}
          size="sm"
          className="w-24"
          aria-label={t(`${NS}.fields.minutes`)}
          value={String(action.durationMinutes)}
          onChange={(event) =>
            onChange({
              ...action,
              durationMinutes: Math.max(
                1,
                Math.min(1440, Math.trunc(Number(event.target.value)) || 1),
              ),
            })
          }
        />
      );
    case "notify_members":
    case "send_email":
      return (
        <RecipientsFields
          value={action.recipients}
          commentTrigger={commentTrigger}
          onChange={(recipients) => onChange({ ...action, recipients })}
          {...slot}
        />
      );
    case "post_to_channel":
      return (
        <ChannelPicker
          value={[action.integrationId]}
          onChange={([integrationId = ""]) =>
            onChange({ ...action, integrationId })
          }
          {...slot}
        />
      );
    case "place_in_column":
      return <PlaceActionFields action={action} onChange={onChange} />;
    case "sort_column":
      return <SortActionFields action={action} onChange={onChange} {...slot} />;
    default:
      return null;
  }
}
