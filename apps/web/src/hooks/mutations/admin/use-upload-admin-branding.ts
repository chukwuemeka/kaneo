import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { uploadAdminBranding } from "@/fetchers/admin/upload-admin-branding";
import { type BrandingKind, readBrandingFile } from "@/lib/branding-image";
import { toast } from "@/lib/toast";
import { refreshAfterBrandingChange } from "./refresh-after-branding-change";

function useUploadAdminBranding() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ kind, file }: { kind: BrandingKind; file: File }) =>
      uploadAdminBranding({ kind, ...(await readBrandingFile(file)) }),
    onSuccess: () => {
      refreshAfterBrandingChange(queryClient);
      toast.success(t("settings:adminSettings.branding.toast.saved"));
    },
    onError: (error) => {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t("settings:adminSettings.branding.toast.error"),
      );
    },
  });
}

export default useUploadAdminBranding;
