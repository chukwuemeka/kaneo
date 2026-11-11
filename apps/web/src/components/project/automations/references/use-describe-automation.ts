import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  type DescribeContext,
  describeAutomation,
} from "../model/describe-automation";
import { useReferences } from "./automation-references";

type Definition = Parameters<typeof describeAutomation>[0];

// Renders a definition as its sentence with the project's names.
export function useDescribeAutomation() {
  const { t, i18n } = useTranslation();
  const { lookup } = useReferences();
  return useCallback(
    (definition: Definition) => {
      const ctx: DescribeContext = {
        t: (key, options) => t(key, options) as string,
        lookup,
        locale: i18n.resolvedLanguage || i18n.language || "en-US",
      };
      return describeAutomation(definition, ctx);
    },
    [t, i18n.resolvedLanguage, i18n.language, lookup],
  );
}
