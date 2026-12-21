"use client";

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { THEME_COLORS } from "@/app/manifest";

/**
 * Light, dark or the device's own scheme, kept in this browser. Sets `.dark`
 * on <html> before the first paint, so a dark page never flashes white.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      storageKey="flumii:theme"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      // The inline script runs on the server's HTML only; on the client it is
      // inert text, so React does not warn about rendering a <script>.
      scriptProps={{
        type: typeof window === "undefined" ? "text/javascript" : "text/plain",
      }}
    >
      {/* Reads the URL, so it must not hold up prerendering; it draws nothing. */}
      <Suspense fallback={null}>
        <ThemeColorSync />
      </Suspense>
      {children}
    </NextThemesProvider>
  );
}

/**
 * The viewport's theme-color follows the device's scheme; when the Learner
 * picks a theme unlike the device's, the status bar follows the pick instead.
 */
function ThemeColorSync() {
  const { resolvedTheme } = useTheme();
  const pathname = usePathname();

  useEffect(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return;
    const color = THEME_COLORS[resolvedTheme];
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute("content", color);
    }
  }, [resolvedTheme, pathname]);

  return null;
}
