import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  type DescribeContext,
  describeAutomation,
} from "../model/describe-automation";
import { moveTargetProjectId, referenceKinds } from "../model/reference-kinds";
import { useReferenceLookup } from "./use-reference-lookup";

type Definition = Parameters<typeof describeAutomation>[0];

// The definition's sentence with the project's names, loading only the
// reference lists the sentence mentions.
export function useDescribeAutomation(definition: Definition) {
  const { t, i18n } = useTranslation();
  const kindKey = [...referenceKinds(definition)].sort().join(",");
  const kinds = useMemo(
    () => new Set(kindKey ? kindKey.split(",") : []),
    [kindKey],
  ) as ReadonlySet<Parameters<DescribeContext["lookup"]>[0]>;
  const lookup = useReferenceLookup(kinds, moveTargetProjectId(definition));
  const ctx: DescribeContext = {
    t: (key, options) => t(key, options) as string,
    lookup,
    locale: i18n.resolvedLanguage || i18n.language || "en-US",
  };
  return describeAutomation(definition, ctx);
}
