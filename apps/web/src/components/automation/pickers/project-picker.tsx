import { useTranslation } from "react-i18next";
import icons from "@/constants/project-icons";
import { useAutomationScope } from "../references/automation-references";
import { useReferenceProjects } from "../references/use-reference-projects";
import { OptionPicker, type OptionPickerProps } from "./option-picker";

type ProjectPickerProps = Omit<OptionPickerProps, "options" | "label"> & {
  label?: string;
  // Adds an option with an empty value, e.g. "any project".
  emptyOption?: string;
  // Keeps the rule's own project in the list; it is left out by default.
  includeCurrent?: boolean;
};

export function ProjectPicker({
  emptyOption,
  includeCurrent = false,
  label,
  ...props
}: ProjectPickerProps) {
  const { t } = useTranslation();
  const { projectId } = useAutomationScope();
  const { items: projects } = useReferenceProjects();
  const options = [
    ...(emptyOption ? [{ value: "", label: emptyOption, pinned: true }] : []),
    ...projects
      .filter((project) => includeCurrent || project.id !== projectId)
      .map((project) => {
        const ProjectIcon =
          icons[project.icon as keyof typeof icons] || icons.Layout;
        return {
          value: project.id,
          label: project.name,
          icon: <ProjectIcon className="text-muted-foreground" />,
        };
      }),
  ];
  return (
    <OptionPicker
      label={label ?? t("settings:automations.references.project")}
      options={options}
      {...props}
    />
  );
}
