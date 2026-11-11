import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import type { AutomationKind } from "@/fetchers/automation/types";
import type { AutomationDraft } from "../model/automation-draft";
import { templatesFor } from "../model/starter-templates";
import { useReferences } from "../references/automation-references";

type TemplateMenuProps = {
  kind: AutomationKind;
  onPick: (draft: AutomationDraft) => void;
};

const NS = "settings:automations.templates";

// Opens the builder prefilled from a static starter template.
export function TemplateMenu({ kind, onPick }: TemplateMenuProps) {
  const { t } = useTranslation();
  const { providers } = useReferences();
  const templates = templatesFor(kind, providers);
  if (templates.length === 0) return null;

  return (
    <Menu>
      <MenuTrigger render={<Button variant="outline" size="sm" />}>
        {t(`${NS}.title`)}
        <ChevronDown aria-hidden />
      </MenuTrigger>
      <MenuPopup align="start" className="min-w-64">
        {templates.map((template) => (
          <MenuItem
            key={template.id}
            onClick={() =>
              onPick(
                template.build({
                  t: (key, options) => t(key, options) as string,
                  providers,
                }),
              )
            }
          >
            {t(`${NS}.${template.titleKey}`)}
          </MenuItem>
        ))}
      </MenuPopup>
    </Menu>
  );
}
