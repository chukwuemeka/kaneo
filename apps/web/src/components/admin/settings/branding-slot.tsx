import { type ChangeEvent, useRef } from "react";
import { useTranslation } from "react-i18next";
import { SettingsRow } from "@/components/settings/settings-row";
import { Button } from "@/components/ui/button";
import useDeleteAdminBranding from "@/hooks/mutations/admin/use-delete-admin-branding";
import useUploadAdminBranding from "@/hooks/mutations/admin/use-upload-admin-branding";
import {
  BRANDING_ACCEPT,
  type BrandingKind,
  checkBrandingFile,
} from "@/lib/branding-image";
import { resolveApiAssetSrc } from "@/lib/resolve-api-asset-src";
import { toast } from "@/lib/toast";

const KEY_BY_KIND = {
  logo_light: "logoLight",
  logo_dark: "logoDark",
  icon: "icon",
} as const;

type BrandingSlotProps = {
  kind: BrandingKind;
  url: string | null;
};

export function BrandingSlot({ kind, url }: BrandingSlotProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadAdminBranding();
  const remove = useDeleteAdminBranding();
  const busy = upload.isPending || remove.isPending;
  const name = KEY_BY_KIND[kind];

  const handleSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = checkBrandingFile(file);
    if (problem) {
      toast.error(t(`settings:adminSettings.branding.invalid.${problem}`));
      return;
    }
    upload.mutate({ kind, file });
  };

  return (
    <SettingsRow
      title={t(`settings:adminSettings.branding.${name}`)}
      description={t(`settings:adminSettings.branding.${name}Hint`)}
    >
      <div className="flex items-center gap-3">
        <div
          data-testid={`branding-preview-${kind}`}
          className={`flex h-12 w-28 items-center justify-center overflow-hidden rounded-md border border-border/50 ${
            kind === "logo_dark" ? "bg-zinc-900" : "bg-white"
          }`}
        >
          {url ? (
            <img
              src={resolveApiAssetSrc(url)}
              alt={t(`settings:adminSettings.branding.${name}`)}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <span
              className={`text-xs ${
                kind === "logo_dark" ? "text-zinc-400" : "text-zinc-500"
              }`}
            >
              {t("settings:adminSettings.branding.default")}
            </span>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={BRANDING_ACCEPT}
          className="hidden"
          data-testid={`branding-input-${kind}`}
          onChange={handleSelected}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          {url
            ? t("settings:adminSettings.branding.replace")
            : t("settings:adminSettings.branding.upload")}
        </Button>
        {url ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => remove.mutate(kind)}
          >
            {t("settings:adminSettings.branding.remove")}
          </Button>
        ) : null}
      </div>
    </SettingsRow>
  );
}
