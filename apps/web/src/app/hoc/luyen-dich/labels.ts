import { DIRECTIONS, type Direction } from "@flumii/core";

/** Each direction as the Learner reads it, and as it appears in URLs. */
export const DIRECTION_LABELS: Record<Direction, string> = {
  "en-vi": "Anh → Việt",
  "vi-en": "Việt → Anh",
};

const DIRECTION_SLUGS: Record<Direction, string> = {
  "en-vi": "anh-viet",
  "vi-en": "viet-anh",
};

export function directionSlug(direction: Direction): string {
  return DIRECTION_SLUGS[direction];
}

/** The direction a URL slug names, if any. */
export function directionFromSlug(slug: unknown): Direction | undefined {
  return DIRECTIONS.find((d) => DIRECTION_SLUGS[d] === slug);
}

export function isDirection(value: unknown): value is Direction {
  return DIRECTIONS.includes(value as Direction);
}

/** The language a Learner reads in `direction`, for `lang` attributes. */
export function sourceLang(direction: Direction): "en" | "vi" {
  return direction === "en-vi" ? "en" : "vi";
}

export function targetLang(direction: Direction): "en" | "vi" {
  return direction === "en-vi" ? "vi" : "en";
}
