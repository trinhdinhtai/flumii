import { describe, expect, it } from "vitest";
import { GRAMMAR_POINTS } from ".";

describe("The Grammar Point catalogue", () => {
  it("gives each point a key and a Vietnamese name no other point has", () => {
    const keys = GRAMMAR_POINTS.map(({ key }) => key);
    // Lowercased: two names told apart only by case would read as one.
    const names = GRAMMAR_POINTS.map(({ name }) => name.normalize("NFC").toLowerCase());

    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(names).size).toBe(names.length);
    for (const key of keys) expect(key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("has points heard often that no lesson teaches yet", () => {
    expect(GRAMMAR_POINTS).toEqual(
      expect.arrayContaining([
        { key: "question-tags", name: "Câu hỏi đuôi" },
        { key: "indirect-questions", name: "Câu hỏi gián tiếp" },
        expect.objectContaining({ key: "should" }),
        expect.objectContaining({ key: "might" }),
      ]),
    );
  });
});
