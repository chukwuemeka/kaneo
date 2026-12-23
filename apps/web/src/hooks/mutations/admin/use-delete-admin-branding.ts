import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { deleteAdminBranding } from "@/fetchers/admin/delete-admin-branding";
import { toast } from "@/lib/toast";
import { refreshAfterBrandingChange } from "./refresh-after-branding-change";

function useDeleteAdminBranding() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAdminBranding,
    onSuccess: () => {
      refreshAfterBrandingChange(queryClient);
      toast.success(t("settings:adminSettings.branding.toast.removed"));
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

export default useDeleteAdminBranding;
