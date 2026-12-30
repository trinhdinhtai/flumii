import { describe, expect, it } from "vitest";
import { breadcrumbData, GRAMMAR_PATH_METADATA, lessonMetadata, robotsFor, sitemapFor } from "./search-engines";

const origin = new URL("https://flumii.app");

describe("sitemapFor", () => {
  it("lists the public pages and every lesson given, by full address", () => {
    const path = [
      { lessons: [{ slug: "dong-tu-to-be-a1" }, { slug: "mao-tu-a1" }] },
      { lessons: [{ slug: "cau-che-b2" }] },
    ];
    // No lastModified: Flumii keeps no date of when a lesson's content last changed.
    expect(sitemapFor(path, origin)).toEqual([
      { url: "https://flumii.app/" },
      { url: "https://flumii.app/ngu-phap" },
      { url: "https://flumii.app/ngu-phap/dong-tu-to-be-a1" },
      { url: "https://flumii.app/ngu-phap/mao-tu-a1" },
      { url: "https://flumii.app/ngu-phap/cau-che-b2" },
      { url: "https://flumii.app/chinh-sach-quyen-rieng-tu" },
    ]);
  });
});

describe("robotsFor", () => {
  it("lets every page be read, the Operator's too, and points to the sitemap", () => {
    expect(robotsFor(origin)).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://flumii.app/sitemap.xml",
    });
  });
});

describe("the metadata of the grammar path", () => {
  it("says Ngữ pháp tiếng Anh in its title, and has one address", () => {
    expect(GRAMMAR_PATH_METADATA.title).toContain("Ngữ pháp tiếng Anh");
    expect(GRAMMAR_PATH_METADATA.alternates).toEqual({ canonical: "/ngu-phap" });
  });
});

describe("lessonMetadata", () => {
  const lesson = {
    slug: "cau-che-b2",
    title: "Câu chẻ",
    level: "B2" as const,
    explanation: "Câu chẻ dùng **it is** để nhấn mạnh một phần của câu. Phần đó đứng sau be.\n\n## Cấu trúc\n> It + be + X + that",
  };

  it("names the lesson and its level, sums it up in plain text, and gives it one address", () => {
    expect(lessonMetadata(lesson)).toEqual({
      title: "Câu chẻ (B2) · Ngữ pháp tiếng Anh · Flumii",
      description: "Câu chẻ dùng it is để nhấn mạnh một phần của câu.",
      alternates: { canonical: "/ngu-phap/cau-che-b2" },
    });
  });

  it("falls back to what the app says of itself when the explanation has no paragraph", () => {
    expect(lessonMetadata({ ...lesson, explanation: "- chỉ có danh sách" }).description).toContain("Flumii");
  });

  it("keeps an address with no published lesson out of search results", () => {
    const metadata = lessonMetadata(null);
    expect(metadata.robots).toEqual({ index: false });
    expect(metadata.alternates).toBeUndefined();
  });
});

describe("breadcrumbData", () => {
  it("is the trail as a schema.org BreadcrumbList, by full address", () => {
    const trail = [
      { label: "Ngữ pháp", href: "/ngu-phap" },
      { label: "Câu chẻ", href: "/ngu-phap/cau-che-b2" },
    ];
    expect(breadcrumbData(trail, origin)).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Ngữ pháp", item: "https://flumii.app/ngu-phap" },
        { "@type": "ListItem", position: 2, name: "Câu chẻ", item: "https://flumii.app/ngu-phap/cau-che-b2" },
      ],
    });
  });
});
