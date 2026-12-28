import type { GrammarScore } from "./grammar-run";

/** The share of its exercises, in percent, a Grammar Run must have right to complete its Grammar Lesson. */
export const GRAMMAR_PASS_PERCENT = 70;

/** The fewest exercises right that pass a Grammar Run of `total`. */
export function rightsToPass(total: number): number {
  return Math.ceil((total * GRAMMAR_PASS_PERCENT) / 100);
}

/** Whether a Grammar Run with this score completes its Grammar Lesson. */
export function isPassingScore({ right, total }: GrammarScore): boolean {
  return right >= rightsToPass(total);
}
