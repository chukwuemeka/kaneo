import type { QueryClient } from "@tanstack/react-query";
import { ADMIN_AUDIT_LOG_QUERY_KEY } from "@/hooks/queries/admin/use-admin-audit-log";
import { ADMIN_SETTINGS_QUERY_KEY } from "@/hooks/queries/admin/use-admin-settings";
import { configQueryOptions } from "@/hooks/queries/config/use-get-config";

/** Previews and the app logo read the public config; the audit log lists changes. */
export function refreshAfterBrandingChange(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ADMIN_SETTINGS_QUERY_KEY });
  queryClient.invalidateQueries({ queryKey: configQueryOptions().queryKey });
  queryClient.invalidateQueries({ queryKey: ADMIN_AUDIT_LOG_QUERY_KEY });
}
