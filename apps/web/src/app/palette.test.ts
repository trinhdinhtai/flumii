import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join("src", "app", "globals.css"), "utf8");

/** The custom properties a top-level rule such as `:root` or `.dark` sets. */
function tokens(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.:]/g, "\\$&");
  const block = css.match(new RegExp(`^${escaped}\\s*\\{([^}]*)\\}`, "m"));
  if (!block) throw new Error(`no ${selector} block in globals.css`);
  const found: Record<string, string> = {};
  for (const [, name, value] of block[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    found[name] = value.trim();
  }
  return found;
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const match = hex.match(/^#([0-9a-f]{6})$/i);
  if (!match) throw new Error(`${hex} is not a #rrggbb colour`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(match[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text on the ground it sits on: each pair must reach WCAG AA, 4.5:1. */
const PAIRS: [text: string, ground: string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["muted-foreground", "background"],
  ["muted-foreground", "muted"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-accent-foreground", "sidebar-accent"],
  ["destructive", "background"],
  ["avatar-1-foreground", "avatar-1"],
  ["avatar-2-foreground", "avatar-2"],
  ["avatar-3-foreground", "avatar-3"],
  ["avatar-4-foreground", "avatar-4"],
  ["avatar-5-foreground", "avatar-5"],
];

describe("the colour palette", () => {
  const themes = { light: tokens(":root"), dark: tokens(".dark") };

  it("gives the dark theme every colour the light theme has", () => {
    const colours = (t: Record<string, string>) =>
      Object.keys(t).filter((name) => name !== "radius");
    expect(colours(themes.dark).sort()).toEqual(colours(themes.light).sort());
  });

  for (const [theme, t] of Object.entries(themes)) {
    it.each(PAIRS)(`keeps %s readable on %s in the ${theme} theme`, (text, ground) => {
      expect(contrast(t[text], t[ground])).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("brings the amber up on the dark ground", () => {
    expect(themes.dark.primary).not.toBe(themes.light.primary);
    expect(contrast(themes.dark.primary, themes.dark.background)).toBeGreaterThanOrEqual(4.5);
  });
});
