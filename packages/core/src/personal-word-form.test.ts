import { describe, expect, it } from "vitest";
import { personalWordProblems } from "./personal-word-form";

const word = { term: "onboarding", partOfSpeech: "n", meaning: "sự hội nhập" };

describe("personalWordProblems", () => {
  it("finds nothing wrong with a Word that has what it needs", () => {
    expect(personalWordProblems(word)).toEqual([]);
    expect(personalWordProblems({ ...word, definition: "a".repeat(200), example: "a".repeat(900) })).toEqual([]);
  });

  it("names what is missing or unknown, in the order of the form", () => {
    expect(personalWordProblems({ term: " \n", partOfSpeech: "", meaning: " " })).toEqual([
      "term",
      "partOfSpeech",
      "meaning",
    ]);
    expect(personalWordProblems({ ...word, partOfSpeech: "xyz" })).toEqual(["partOfSpeech"]);
  });

  it("names a Definition over 200 characters, counted once tidied", () => {
    expect(
      personalWordProblems({ ...word, definition: "a".repeat(201), definitionTranslation: `${"b".repeat(200)}   ` }),
    ).toEqual(["definition"]);
  });
});
