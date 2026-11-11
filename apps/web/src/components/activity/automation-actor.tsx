import { useTranslation } from "react-i18next";
import type { AutomationAttribution } from "./automation-attribution";

const NS = "activity:automation";

// The rule or button in an activity line, per the design: "Ada … via Ship
// it" for buttons, "Close out … · triggered by Ada" for rules, "… · due
// date" for due-date rules.
export function AutomationActorSuffix({
  attribution,
  userName,
}: {
  attribution: AutomationAttribution;
  userName: string | null;
}) {
  const { t } = useTranslation();
  const { name, source } = attribution;
  let text: string | null;
  if (source === "button") text = t(`${NS}.viaButton`, { button: name });
  else if (source === "due") text = t(`${NS}.byDueDate`);
  else if (source === "rule")
    text = userName ? t(`${NS}.triggeredBy`, { user: userName }) : null;
  else text = userName ? t(`${NS}.byRule`, { rule: name }) : null;
  return text ? <span className="text-muted-foreground">{text} </span> : null;
}
