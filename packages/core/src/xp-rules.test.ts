import { describe, expect, it } from "vitest";
import { xpForRedo } from "./xp-rules";

describe("XP for a redo", () => {
  it("is half the XP, rounded down", () => {
    expect(xpForRedo(20)).toBe(10);
    expect(xpForRedo(15)).toBe(7);
    expect(xpForRedo(1)).toBe(0);
  });
});
