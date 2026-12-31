/**
 * Where a total XP (lá) stands on the ladder of XP Levels (Cấp). Everyone
 * starts at 1, and going from N to N + 1 takes 50 × N more XP, with no
 * highest. This module alone knows the ladder; an XP Level is never stored.
 * It needs no database, so the client can use it.
 */
export type XpLevelStanding = {
  xpLevel: number;
  /** The XP earned so far within this XP Level; 0 on just reaching it. */
  earned: number;
  /** The XP this whole XP Level takes. */
  needed: number;
  /** The XP still missing to reach the next XP Level. */
  missing: number;
};

const XP_STEP = 50;

/** The total XP it takes to be at an XP Level: 0, 50, 150, 300, … */
function xpToReach(xpLevel: number): number {
  return (XP_STEP * xpLevel * (xpLevel - 1)) / 2;
}

/** The XP Level a total XP gives, and how far into it that total is. */
export function xpLevelOf(totalXp: number): XpLevelStanding {
  // xpToReach solved for the XP Level. The square root may round across a
  // threshold, so the thresholds themselves have the last word.
  let xpLevel = Math.floor((1 + Math.sqrt(1 + (8 * totalXp) / XP_STEP)) / 2);
  if (totalXp < xpToReach(xpLevel)) xpLevel--;
  else if (totalXp >= xpToReach(xpLevel + 1)) xpLevel++;

  const earned = totalXp - xpToReach(xpLevel);
  const needed = XP_STEP * xpLevel;
  return { xpLevel, earned, needed, missing: needed - earned };
}
