import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { publicAddress, visitorPage } from "./visitor-pages";

describe("visitorPage", () => {
  it("opens the grammar path and its lessons to a Visitor", () => {
    expect(visitorPage("/ngu-phap")).toBe("/khach/ngu-phap");
    expect(visitorPage("/ngu-phap/dong-tu-to-be-a1")).toBe("/khach/ngu-phap/dong-tu-to-be-a1");
  });

  it("keeps every way of doing exercises for Learners", () => {
    for (const path of [
      "/ngu-phap/dong-tu-to-be-a1/lam-bai",
      "/ngu-phap/on-cau-sai",
      "/ngu-phap/on-tap-tron",
      "/ngu-phap/on-tap-tron/be-hay-do",
      "/ngu-phap/kiem-tra-dau-vao/a1",
      "/ngu-phap/dong-tu-to-be-a1/trang-moi",
    ]) {
      expect(visitorPage(path), path).toBeNull();
    }
  });

  it("keeps the rest of the app for Learners", () => {
    for (const path of ["/tu-vung", "/luyen-nghe", "/hoc/tien-do", "/quan-ly/ngu-phap", "/ngu-phapx", "/"]) {
      expect(visitorPage(path), path).toBeNull();
    }
  });

  // A page added beside the lessons must be reserved, or a Visitor would
  // be told there is no such lesson instead of being asked to sign in.
  it("does not take any page beside the lessons for a lesson", () => {
    const app = join(import.meta.dirname, "../app");
    const pages = ["ngu-phap", "(khung)/ngu-phap"]
      .map((folder) => join(app, folder))
      .filter((folder) => existsSync(folder))
      .flatMap((folder) => readdirSync(folder, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && !/^[[(_@]/.test(entry.name))
      .map(({ name }) => name);
    expect(pages).toContain("on-tap-tron");
    for (const name of pages) expect(visitorPage(`/ngu-phap/${name}`), name).toBeNull();
  });
});

describe("publicAddress", () => {
  it("sends the Visitor's version of a page to the page's own address", () => {
    expect(publicAddress("/khach/ngu-phap")).toBe("/ngu-phap");
    expect(publicAddress("/khach/ngu-phap/dong-tu-to-be-a1")).toBe("/ngu-phap/dong-tu-to-be-a1");
  });

  it("sends anything else under it to /, never off the site", () => {
    for (const path of ["/khach", "/khach/tu-vung", "/khach//evil.example"]) expect(publicAddress(path), path).toBe("/");
  });

  it("leaves every other address alone", () => {
    for (const path of ["/", "/ngu-phap", "/khach-san"]) expect(publicAddress(path), path).toBeNull();
  });
});
