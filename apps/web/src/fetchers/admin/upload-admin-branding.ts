import { client } from "@kaneo/libs";
import { HttpError } from "@/lib/http-error";
import type { BrandingKind } from "@/lib/branding-image";

export async function uploadAdminBranding({
  kind,
  contentType,
  data,
}: {
  kind: BrandingKind;
  contentType: string;
  data: string;
}) {
  const response = await client.admin.branding[":kind"].$put({
    param: { kind },
    json: { contentType, data },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}
