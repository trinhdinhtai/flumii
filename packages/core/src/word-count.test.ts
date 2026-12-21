import { describe, expect, it } from "vitest";
import { countWords } from "./word-count";

describe("Counting the words of a Writing", () => {
  it("counts the words between spaces and line breaks", () => {
    expect(countWords("I went to the beach last weekend.")).toBe(7);
    expect(countWords("  Dear Anna,\n\nThank you\tfor   your email.  ")).toBe(7);
  });

  it("is 0 for nothing but spaces", () => {
    expect(countWords("")).toBe(0);
    expect(countWords(" \n\t ")).toBe(0);
  });

  it("counts a word with an apostrophe, a hyphen or a number in it as one word", () => {
    expect(countWords("I don't like well-known places.")).toBe(5);
    expect(countWords("It costs 3.5 dollars at 9:30.")).toBe(6);
  });

  it("does not count punctuation standing alone", () => {
    expect(countWords("I was tired - very tired ... !")).toBe(5);
    expect(countWords("“ Hello ” , she said — then left .")).toBe(5);
  });
});
