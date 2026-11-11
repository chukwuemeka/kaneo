import { useQueryClient } from "@tanstack/react-query";
import { Zap } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { ConfirmDialog } from "@/components/sheet";
import { Txt } from "@/components/text";
import { useToast } from "@/components/toast";
import { Touch } from "@/components/ui";
import { api } from "@/lib/api/endpoints";
import type { Column } from "@/lib/api/types";
import { radius, useColors } from "@/theme";

import { SectionTitle } from "../sections";
import { needsConfirm } from "./needs-confirm";
import { runCardButton, runInvalidationKeys } from "./run-card-button";
import { useCardButtons, type CardButton } from "./use-card-buttons";

/** Horizontal strip of the project's card buttons in task detail. */
export function CardButtons({
  taskId,
  projectId,
  columns,
}: {
  taskId: string;
  projectId: string;
  columns: readonly Column[];
}) {
  const { t } = useTranslation(["mobile"]);
  const c = useColors();
  const toast = useToast();
  const client = useQueryClient();
  const buttons = useCardButtons(projectId);
  const [running, setRunning] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<CardButton | null>(null);

  if (!buttons.data?.length) return null;

  const run = async (button: CardButton) => {
    setRunning(button.id);
    const result = await runCardButton(button, taskId, api.runCardButton);
    toast.show(result.message, result.kind);
    setRunning(null);
    for (const queryKey of runInvalidationKeys(taskId, projectId))
      void client.invalidateQueries({ queryKey });
  };

  const press = (button: CardButton) => {
    if (!button.state.canRun) {
      const reason = button.state.reason ?? "permission";
      toast.show(t(`mobile:taskDetail.automationButtons.reason.${reason}`));
      return;
    }
    if (needsConfirm(button.actions, columns)) setConfirming(button);
    else void run(button);
  };

  return (
    <View>
      <SectionTitle title={t("mobile:taskDetail.automationButtons.label")} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {buttons.data.map((button) => {
          const blocked = !button.state.canRun;
          const busyElsewhere = running !== null && running !== button.id;
          return (
            <Touch
              key={button.id}
              onPress={() => press(button)}
              disabled={running !== null}
              accessibilityRole="button"
              accessibilityLabel={t(
                "mobile:taskDetail.automationButtons.runButton",
                { name: button.name },
              )}
              accessibilityState={{
                disabled: blocked || busyElsewhere,
                busy: running === button.id,
              }}
              accessibilityHint={
                blocked
                  ? t(
                      `mobile:taskDetail.automationButtons.reason.${button.state.reason ?? "permission"}`,
                    )
                  : undefined
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                height: 32,
                paddingHorizontal: 10,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: c.hairline,
                backgroundColor: c.surface,
                opacity: blocked || running === button.id ? 0.5 : 1,
              }}
            >
              <Zap size={14} color={c.ink2} strokeWidth={2} />
              <Txt variant="meta" weight="medium" numberOfLines={1}>
                {button.name}
              </Txt>
            </Touch>
          );
        })}
      </ScrollView>
      <ConfirmDialog
        visible={confirming !== null}
        title={t("mobile:taskDetail.automationButtons.confirm.title", {
          name: confirming?.name ?? "",
        })}
        message={t("mobile:taskDetail.automationButtons.confirm.description")}
        confirmLabel={t("mobile:taskDetail.automationButtons.confirm.run")}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          const button = confirming;
          setConfirming(null);
          if (button) void run(button);
        }}
      />
    </View>
  );
}
