import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import manifest, { THEME_COLORS, themeColor } from "./manifest";

describe("the web app manifest", () => {
  it("installs Flumii as a standalone app in the brand colour", () => {
    const m = manifest();
    expect(m.name).toBe("Flumii");
    expect(m.short_name).toBe("Flumii");
    expect(m.lang).toBe("vi");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#906309");
  });

  it("offers the icon sizes Android needs, including a maskable one", () => {
    const icons = manifest().icons ?? [];
    expect(icons.map((i) => i.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("points only at icons that are in public/", () => {
    for (const icon of manifest().icons ?? []) {
      expect(existsSync(join("public", icon.src)), icon.src).toBe(true);
    }
  });
});

describe("the status bar colour", () => {
  const css = readFileSync(join("src", "app", "globals.css"), "utf8");
  const darkGround = css.match(/^\.dark\s*\{[^}]*--background:\s*([^;]+);/m)?.[1];

  it("stays the brand amber in the light theme, as in the manifest", () => {
    expect(THEME_COLORS.light).toBe("#906309");
    expect(manifest().theme_color).toBe(THEME_COLORS.light);
  });

  it("is the dark theme's ground in the dark theme", () => {
    expect(darkGround).toBeDefined();
    expect(THEME_COLORS.dark).toBe(darkGround);
  });

  it("is declared for both colour schemes", () => {
    expect(themeColor).toEqual([
      { media: "(prefers-color-scheme: light)", color: "#906309" },
      { media: "(prefers-color-scheme: dark)", color: darkGround },
    ]);
  });
});
