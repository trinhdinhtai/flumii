import { describe, expect, it } from "vitest";
import { robotsFor, sitemapFor } from "./search-engines";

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
