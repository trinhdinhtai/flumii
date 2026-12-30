import type { GrammarScore } from "./grammar-run";

/** The share of its exercises, in percent, a Grammar Run must have right to complete its Grammar Lesson. */
export const GRAMMAR_PASS_PERCENT = 70;

/** The share of its exercises, in percent, a Placement Test must have right to pass. */
export const PLACEMENT_PASS_PERCENT = 80;

/** The fewest exercises right of `total` that are `percent` of them: by default, those that pass a Grammar Run. */
export function rightsToPass(total: number, percent = GRAMMAR_PASS_PERCENT): number {
  return Math.ceil((total * percent) / 100);
}

/** Whether this score is `percent` right: by default, whether a Grammar Run with it completes its Grammar Lesson. */
export function isPassingScore({ right, total }: GrammarScore, percent = GRAMMAR_PASS_PERCENT): boolean {
  return right >= rightsToPass(total, percent);
}
