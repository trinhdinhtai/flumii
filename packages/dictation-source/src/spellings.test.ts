import { describe, expect, it } from "vitest";
import { acceptedSpellingsFrom } from "./spellings";

describe("acceptedSpellingsFrom", () => {
  it("skips words with no alternative", () => {
    expect(acceptedSpellingsFrom([["Have"], ["you"]])).toEqual([]);
  });

  it("drops the punctuation that ends a word, also inside an alternative", () => {
    expect(acceptedSpellingsFrom([["£200.", "200. pounds"]])).toEqual([
      { phrase: "£200", spelling: "200 pounds" },
    ]);
    expect(acceptedSpellingsFrom([["OK.", "okay"]])).toEqual([{ phrase: "OK", spelling: "okay" }]);
  });

  it("leaves out alternatives Dictation takes as the same words", () => {
    expect(acceptedSpellingsFrom([["two-day", "two day", "2 day", "2-day"]])).toEqual([{ phrase: "two-day", spelling: "2 day" }]);
  });

  it("keeps each alternative of a phrase", () => {
    expect(acceptedSpellingsFrom([["didn't", "did not"], ["I'm", "I am"]])).toEqual([
      { phrase: "didn't", spelling: "did not" },
      { phrase: "I'm", spelling: "I am" },
    ]);
  });
});
