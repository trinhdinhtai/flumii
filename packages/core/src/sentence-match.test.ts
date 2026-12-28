import { describe, expect, it } from "vitest";
import { sentenceCovers, sentencesMatch } from "./sentence-match";

describe("Two English sentences written differently", () => {
  it.each([
    ["letter case", "she IS here", "She is here"],
    ["commas", "If it rains we, will stay", "If it rains, we will stay"],
    ["a comma with no space after it", "If it rains,we will stay", "If it rains, we will stay"],
    ["a comma in a number", "It costs 1000 dong", "It costs 1,000 dong"],
    ["punctuation ending a sentence", "She is here", "She is here!"],
    ["punctuation ending a sentence before another", "I am tired I went home", "I am tired. I went home."],
    ["extra spaces", "  she   is here ", "She is here"],
    ["punctuation ending a sentence in quotation marks", '"I am tired" she said', '"I am tired." she said'],
    ["the kind of apostrophe", "Lan’s book", "Lan's book"],
    ["the mark typed for an apostrophe", "isn´t it Lan`s", "isn't it Lan's"],
    ["the kind of quotation mark", "“Yes” she said", '"Yes" she said'],
  ])("are one whatever their %s", (_, a, b) => {
    expect(sentencesMatch(a, b)).toBe(true);
    expect(sentencesMatch(b, a)).toBe(true);
  });

  it.each([
    ["weren't", "were not"],
    ["DON’T", "do not"],
    ["can't", "cannot"],
    ["can't", "can not"],
    ["won't", "will not"],
    ["shan't", "shall not"],
    ["Let's go", "Let us go"],
    ["I'm", "I am"],
    ["they're", "they are"],
    ["I've", "I have"],
    ["she'll", "she will"],
    ["wouldn't've gone", "would not have gone"],
    ["she's", "she is"],
    ["she's", "she has"],
    ["Lan's", "Lan's"],
    ["I'd", "I had"],
    ["I'd", "I would"],
    ["I'd've", "I would have"],
  ])("are one when %s stands for %s", (short, full) => {
    expect(sentencesMatch(short, full)).toBe(true);
    expect(sentencesMatch(full, short)).toBe(true);
  });

  it.each([
    ["she is", "she has"],
    ["I had", "I would"],
    ["its", "it's"],
    ["I'd", "I did"],
    ["were", "were not"],
    ["will not", "would not"],
    ["Isn't she", "Is she not"],
    ["", "is"],
  ])("are two when %j is not %j", (a, b) => {
    expect(sentencesMatch(a, b)).toBe(false);
    expect(sentencesMatch(b, a)).toBe(false);
  });
});

describe("A sentence covering another", () => {
  it("matches whatever the other does, so a contraction covers what it stands for but not the other way round", () => {
    expect(sentenceCovers("she's", "she is")).toBe(true);
    expect(sentenceCovers("she is", "she's")).toBe(false);
    expect(sentenceCovers("isn't", "is not")).toBe(true);
    expect(sentenceCovers("is not", "isn't")).toBe(true);
  });
});
