import type { GRAMMAR_POINTS } from "./grammar-point";

type GrammarPointCode = (typeof GRAMMAR_POINTS)[number]["code"];

/** A group of Grammar Points easily mistaken for each other, which a Mixed Grammar Run mixes. */
export type GrammarMix = { code: string; name: string; points: readonly GrammarPointCode[] };

/**
 * The catalogue of what Mixed Grammar Runs mix: each has a fixed code,
 * which the database names it by and its page's address ends with, and the
 * Vietnamese name Learners see. A code in use never changes.
 */
export const GRAMMAR_MIXES = [
  { code: "be-hay-do", name: "Be hay do?", points: ["to-be", "present-simple"] },
  {
    code: "hien-tai-don-hay-tiep-dien",
    name: "Hiện tại đơn hay hiện tại tiếp diễn?",
    points: ["present-simple", "present-continuous"],
  },
  { code: "a-an-the-hay-some-any", name: "A/an, the hay some/any?", points: ["articles", "quantifiers"] },
  {
    code: "qua-khu-don-hay-tiep-dien",
    name: "Quá khứ đơn hay quá khứ tiếp diễn?",
    points: ["past-simple", "past-continuous"],
  },
  {
    code: "qua-khu-don-hay-hien-tai-hoan-thanh",
    name: "Quá khứ đơn hay hiện tại hoàn thành?",
    points: ["past-simple", "present-perfect"],
  },
  { code: "used-to-hay-qua-khu-don", name: "Used to hay quá khứ đơn?", points: ["used-to", "past-simple"] },
  {
    code: "hien-tai-hoan-thanh-hay-hoan-thanh-tiep-dien",
    name: "Hiện tại hoàn thành hay hoàn thành tiếp diễn?",
    points: ["present-perfect", "present-perfect-continuous"],
  },
  { code: "can-must-hay-have-to", name: "Can, must hay have to?", points: ["can", "must-have-to"] },
  {
    code: "cau-dieu-kien-1-2-hay-3",
    name: "Câu điều kiện loại 1, 2 hay 3?",
    points: ["first-conditional", "second-conditional", "third-conditional"],
  },
  {
    code: "wish-would-rather-hay-its-time",
    name: "Wish, would rather hay it's time?",
    points: ["wish-if-only", "would-rather", "its-time"],
  },
] as const satisfies readonly GrammarMix[];

/** The group `code` of the catalogue, or null when it has none. */
export function grammarMix(code: string): GrammarMix | null {
  return GRAMMAR_MIXES.find((mix) => mix.code === code) ?? null;
}
