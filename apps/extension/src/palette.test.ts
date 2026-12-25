import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../../web/src/app/globals.css");
const extension = read("./assets/globals.css");

/** The custom properties set by the first rule that `start` matches. */
function tokens(css: string, start: RegExp): Record<string, string> {
  const [, rule] = css.match(new RegExp(`${start.source}\\s*\\{([^}]*)\\}`, "m")) ?? [];
  if (!rule) throw new Error(`no ${start.source} rule`);
  return Object.fromEntries(
    [...rule.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  );
}

describe("the Extension's colours", () => {
  it("are the app's in the light theme", () => {
    const light = tokens(extension, /^:root/);
    expect(light.primary).toBeDefined();
    expect(tokens(app, /^:root/)).toMatchObject(light);
  });

  it("are the app's in the dark theme", () => {
    const dark = tokens(extension, /^ {2}:root/);
    expect(dark.primary).toBeDefined();
    expect(tokens(app, /^\.dark/)).toMatchObject(dark);
  });

  it("are also those of what floats over a web page, which cannot use the tokens", () => {
    const light = tokens(extension, /^:root/);
    const dark = tokens(extension, /^ {2}:root/);
    const pairs = Object.keys(dark).map((name) => `light-dark(${light[name]}, ${dark[name]})`);
    const used = read("./entrypoints/look-up.content/floating.css").match(/light-dark\([^)]*\)/g) ?? [];
    expect(used.length).toBeGreaterThan(0);
    expect(pairs).toEqual(expect.arrayContaining(used));
  });
});
