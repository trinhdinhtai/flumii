import { describe, expect, it } from "vitest";
import { xpLevelOf } from "./xp-level";

describe("the XP Level of a total XP", () => {
  it.each([
    [0, { xpLevel: 1, earned: 0, needed: 50, missing: 50 }],
    [49, { xpLevel: 1, earned: 49, needed: 50, missing: 1 }],
    [50, { xpLevel: 2, earned: 0, needed: 100, missing: 100 }],
    [149, { xpLevel: 2, earned: 99, needed: 100, missing: 1 }],
    [150, { xpLevel: 3, earned: 0, needed: 150, missing: 150 }],
    [500, { xpLevel: 5, earned: 0, needed: 250, missing: 250 }],
    [2250, { xpLevel: 10, earned: 0, needed: 500, missing: 500 }],
  ])("at %i lá", (totalXp, expected) => {
    expect(xpLevelOf(totalXp)).toEqual(expected);
  });

  it("changes exactly at the threshold of every XP Level up to 1,000", () => {
    let threshold = 0;
    for (let xpLevel = 2; xpLevel <= 1000; xpLevel++) {
      threshold += 50 * (xpLevel - 1);
      expect(xpLevelOf(threshold).xpLevel, `at ${threshold} lá`).toBe(xpLevel);
      expect(xpLevelOf(threshold - 1).xpLevel, `at ${threshold - 1} lá`).toBe(xpLevel - 1);
    }
  });
});
