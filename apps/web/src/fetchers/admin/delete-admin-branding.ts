import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { BrandingKind } from "@/lib/branding-image";

export async function deleteAdminBranding(kind: BrandingKind) {
  const response = await client.admin.branding[":kind"].$delete({
    param: { kind },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
