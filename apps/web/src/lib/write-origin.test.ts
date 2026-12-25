import { describe, expect, it } from "vitest";
import { extensionIds, mayWriteFrom } from "./write-origin";

const ID = "abcdefghijklmnopabcdefghijklmnop";
const OTHER_ID = "ponmlkjihgfedcbaponmlkjihgfedcba";
const allowed = { flumiiUrl: "https://flumii.app/", ids: [ID] };

describe("where a write may come from", () => {
  it("is Flumii and the Extension that is set up", () => {
    expect(mayWriteFrom("https://flumii.app", allowed)).toBe(true);
    expect(mayWriteFrom(`chrome-extension://${ID}`, allowed)).toBe(true);
  });

  it.each([
    "https://example.com",
    "https://flumii.app.example.com",
    "http://flumii.app",
    `chrome-extension://${OTHER_ID}`,
    `https://${ID}`,
    "null",
    "",
    null,
  ])("is not %s", (origin) => {
    expect(mayWriteFrom(origin, allowed)).toBe(false);
  });

  it("is nowhere when nothing is set up", () => {
    const nothing = { flumiiUrl: undefined, ids: extensionIds(undefined) };
    expect(mayWriteFrom(`chrome-extension://${ID}`, nothing)).toBe(false);
    expect(mayWriteFrom("chrome-extension://", nothing)).toBe(false);
    expect(mayWriteFrom("null", nothing)).toBe(false);
  });

  it("takes several Extension IDs, one for each store", () => {
    expect(extensionIds(` ${ID}, ${OTHER_ID},`)).toEqual([ID, OTHER_ID]);
  });
});
