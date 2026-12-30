import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque, Google_Sans_Code } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import "./globals.css";
import { OfflineNotice, RegisterServiceWorker } from "@/components/connection";
import { PageViews } from "@/components/page-views";
import { ThemeProvider } from "@/components/theme";
import { SITE_ORIGIN } from "@/lib/search-engines";
import { themeColor } from "./manifest";
import { DESCRIPTION, SLOGAN } from "./slogan";
import { DeckSidebarScript } from "@/app/tu-vung/deck-sidebar-script";

// Designed for Vietnamese: diacritics sit cleanly at every weight.
const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
});

// The English Word being learned, set large: a display face with optical
// sizes, so the Word stands apart from the Vietnamese around it. Only for
// the term itself; it has no IPA glyphs.
const bricolage = Bricolage_Grotesque({
  variable: "--font-term",
  subsets: ["latin"],
  axes: ["opsz"],
});

// Sign-in codes: every digit as wide as the next, and 0 told from O. Only the
// sign-in pages show one, so the others don't preload it.
const googleSansCode = Google_Sans_Code({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: "variable",
  preload: false,
});

export const metadata: Metadata = {
  // The app's own origin, so og:image is an absolute URL: Facebook and
  // Messenger drop a relative one and show the link with no picture. Left
  // out when not set, for Next.js to use a preview deployment's own address.
  metadataBase: process.env.BETTER_AUTH_URL ? SITE_ORIGIN : undefined,
  title: `Flumii - ${SLOGAN}`,
  description: DESCRIPTION,
  // og:title and og:description come from each page's own title and description.
  openGraph: { type: "website", siteName: "Flumii", locale: "vi_VN" },
  // Added to the home screen on iOS, Flumii opens full screen like an app.
  appleWebApp: { capable: true, title: "Flumii", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets `.dark` and color-scheme on <html> before React
    // hydrates; suppressHydrationWarning lets those attributes stand.
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${bricolage.variable} ${googleSansCode.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/* Like the theme's: marks <html> before the first paint, for the Learn Session skeleton. */}
        <DeckSidebarScript />
        <ThemeProvider>
          <NuqsAdapter>{children}</NuqsAdapter>
          <OfflineNotice />
          <RegisterServiceWorker />
        </ThemeProvider>
        <PageViews />
      </body>
    </html>
  );
}
