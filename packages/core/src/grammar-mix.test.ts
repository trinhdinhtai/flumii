import { expect, it } from "vitest";
import { slugify } from "./content-text";
import { GRAMMAR_MIXES } from "./grammar-mix";
import { grammarPointName } from "./grammar-point";

it("lists ten groups of Grammar Points easily mistaken for each other, in this order", () => {
  expect(GRAMMAR_MIXES.map(({ name }) => name)).toEqual([
    "Be hay do?",
    "Hiện tại đơn hay hiện tại tiếp diễn?",
    "A/an, the hay some/any?",
    "Quá khứ đơn hay quá khứ tiếp diễn?",
    "Quá khứ đơn hay hiện tại hoàn thành?",
    "Used to hay quá khứ đơn?",
    "Hiện tại hoàn thành hay hoàn thành tiếp diễn?",
    "Can, must hay have to?",
    "Câu điều kiện loại 1, 2 hay 3?",
    "Wish, would rather hay it's time?",
  ]);
});

it("gives each group a code of its own, fit for its page's address, and at least two Grammar Points of the catalogue", () => {
  expect(new Set(GRAMMAR_MIXES.map(({ code }) => code)).size).toBe(GRAMMAR_MIXES.length);
  for (const { code, points } of GRAMMAR_MIXES) {
    expect(slugify(code)).toBe(code);
    expect(new Set(points).size).toBeGreaterThanOrEqual(2);
    for (const point of points) expect(grammarPointName(point)).not.toBeNull();
  }
});
