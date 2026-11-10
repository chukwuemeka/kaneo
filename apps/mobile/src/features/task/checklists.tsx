import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Txt } from "@/components/text";
import { Checkbox } from "@/components/ui";
import type { Checklist } from "@/lib/api/types";
import { useColors } from "@/theme";

import { checklistProgress } from "./checklist-progress";
import { SectionTitle } from "./sections";

// Read-only: checklists are edited on the web app for now.
export function Checklists({ checklists }: { checklists: Checklist[] }) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  if (!checklists.length) return null;

  return (
    <View style={{ gap: 12 }}>
      {checklists.map((checklist) => {
        const { completed, total, ratio } = checklistProgress(checklist.items);
        return (
          <View key={checklist.id}>
            <SectionTitle
              title={checklist.title}
              count={t("mobile:taskDetail.checklists.progress", {
                completed,
                total,
              })}
            />
            {total > 0 ? (
              <View
                style={{
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: c.hairline,
                  overflow: "hidden",
                  marginBottom: 6,
                }}
              >
                <View
                  style={{
                    width: `${Math.round(ratio * 100)}%`,
                    height: "100%",
                    backgroundColor: c.successFg,
                  }}
                />
              </View>
            ) : null}
            {checklist.items.map((item) => (
              <View
                key={item.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  minHeight: 40,
                }}
              >
                <Checkbox checked={item.isCompleted} disabled />
                <Txt
                  variant="bodySm"
                  tone={item.isCompleted ? "muted" : undefined}
                  style={
                    item.isCompleted
                      ? { textDecorationLine: "line-through" }
                      : undefined
                  }
                  numberOfLines={2}
                >
                  {item.title}
                </Txt>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
