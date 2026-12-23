import { useEffect } from "react";
import useBranding from "@/hooks/use-branding";
import { applyFavicon } from "@/lib/branding/apply-favicon";

/** Shows the uploaded icon in the browser tab; the default icon otherwise. */
export function FaviconSync() {
  const { icon } = useBranding();

  useEffect(() => {
    applyFavicon(document, icon);
  }, [icon]);

  return null;
}
