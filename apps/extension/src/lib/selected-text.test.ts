import { describe, expect, it } from "vitest";
import { textToLookUp } from "./selected-text";

describe("textToLookUp", () => {
  it("takes a word or a short phrase, without the spaces and punctuation around it", () => {
    expect(textToLookUp("went")).toBe("went");
    expect(textToLookUp("  “Went,” ")).toBe("Went");
    expect(textToLookUp("gave\n   up")).toBe("gave up");
    expect(textToLookUp("don’t")).toBe("don’t");
    expect(textToLookUp("24 hours")).toBe("24 hours");
  });

  it("takes up to 50 characters, counted once tidied", () => {
    expect(textToLookUp(`  ${"a".repeat(50)}.  `)).toBe("a".repeat(50));
    expect(textToLookUp("a".repeat(51))).toBeNull();
  });

  it("leaves blanks, punctuation and numbers alone", () => {
    for (const text of ["", "  \n", "—", "2026", "1,234.5", "26th"]) expect(textToLookUp(text)).toBeNull();
  });

  it("leaves text with letters outside the English alphabet alone", () => {
    for (const text of ["học", "học".normalize("NFD"), "tra word này", "слово", "猫"]) {
      expect(textToLookUp(text)).toBeNull();
    }
  });
});
