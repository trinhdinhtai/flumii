import { expect, it } from "vitest";
import { GRAMMAR_POINTS } from "./grammar-point";

it("gives every Grammar Point a code and a name of its own", () => {
  const codes = GRAMMAR_POINTS.map(({ code }) => code);
  const names = GRAMMAR_POINTS.map(({ name }) => name.toLowerCase());
  expect(new Set(codes).size).toBe(codes.length);
  expect(new Set(names).size).toBe(names.length);
  for (const code of codes) expect(code).toMatch(/^[a-z]+(-[a-z]+)*$/);
});
