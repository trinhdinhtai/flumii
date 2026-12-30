import type { MetadataRoute } from "next";

/** The app's own origin, which full addresses are made from. */
export const SITE_ORIGIN = new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000");

/**
 * What the sitemap lists: the pages anyone can read, with every lesson of
 * `path`, the published ones. With no date of change, as Flumii keeps none
 * for a lesson's content.
 */
export function sitemapFor(path: { lessons: { slug: string }[] }[], origin: URL): MetadataRoute.Sitemap {
  const lessons = path.flatMap(({ lessons }) => lessons.map(({ slug }) => `/ngu-phap/${slug}`));
  return ["/", "/ngu-phap", ...lessons, "/chinh-sach-quyen-rieng-tu"].map((address) => ({
    url: new URL(address, origin).href,
  }));
}

/**
 * Every page may be read. The Operator's are not blocked: they say
 * `noindex`, which a search engine only sees by reading them.
 */
export function robotsFor(origin: URL): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: new URL("/sitemap.xml", origin).href };
}
