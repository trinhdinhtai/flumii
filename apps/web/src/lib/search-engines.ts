import type { Metadata, MetadataRoute } from "next";
import type { GrammarLessonToStudy } from "@flumii/core";
import { lessonSummary } from "@flumii/core/grammar-text";
import { DESCRIPTION } from "@/app/slogan";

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

// Each page names its canonical address without the origin, which Next.js
// adds from the root layout's metadataBase.

/** What the grammar path says of itself in search results and shared links. */
export const GRAMMAR_PATH_METADATA: Metadata = {
  title: "Ngữ pháp tiếng Anh từ A1 đến C2 · Flumii",
  description:
    "Các bài ngữ pháp tiếng Anh xếp theo trình độ, từ cơ bản đến nâng cao, có công thức, câu ví dụ và bài tập chấm ngay.",
  alternates: { canonical: "/ngu-phap" },
};

/** What a Grammar Lesson says of itself there, or an address with no published lesson, given null. */
export function lessonMetadata(
  lesson: Pick<GrammarLessonToStudy, "slug" | "title" | "level" | "explanation"> | null,
): Metadata {
  if (!lesson) return { title: "Không tìm thấy bài ngữ pháp · Flumii", robots: { index: false } };
  return {
    title: `${lesson.title} (${lesson.level}) · Ngữ pháp tiếng Anh · Flumii`,
    description: lessonSummary(lesson.explanation) || DESCRIPTION,
    alternates: { canonical: `/ngu-phap/${lesson.slug}` },
  };
}

/** `trail`, the breadcrumb a page shows, as the schema.org data search engines read. */
export function breadcrumbData(trail: { label: string; href: string }[], origin: URL) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(({ label, href }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: label,
      item: new URL(href, origin).href,
    })),
  };
}
