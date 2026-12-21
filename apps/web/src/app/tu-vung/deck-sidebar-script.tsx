"use client";

import { DECK_SIDEBAR_SCRIPT } from "@/app/tu-vung/deck-sidebar-cookie";

/**
 * Runs DECK_SIDEBAR_SCRIPT inline in the server's HTML, so it has marked
 * <html> before the first paint. Like the theme's script, it is inert text on
 * the client, so React does not warn about rendering a <script>.
 */
export function DeckSidebarScript() {
  return (
    <script
      suppressHydrationWarning
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      dangerouslySetInnerHTML={{ __html: DECK_SIDEBAR_SCRIPT }}
    />
  );
}
