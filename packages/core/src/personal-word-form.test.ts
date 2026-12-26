import { describe, expect, it } from "vitest";
import { personalWordFrom, personalWordProblems, wordFromDrafts } from "./personal-word-form";
import type { WordDraft } from "./word-writer";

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

const NOUN: WordDraft = {
  term: "ramble",
  partOfSpeech: "n",
  meaning: "cuộc đi dạo",
  ipaUk: "/ˈræmbəl/",
  ipaUs: "/ˈræmbəl/",
  example: "We went for a ramble in the hills.",
  exampleTranslation: "Chúng tôi đi dạo trên đồi.",
  definition: "a long walk for pleasure",
  definitionTranslation: "một chuyến đi bộ dài để thư giãn",
};
const VERB: WordDraft = { ...NOUN, partOfSpeech: "v", meaning: "đi dạo" };

/** What a form holds, blank but for `fields`. */
const form = (fields: Record<string, string>) => personalWordFrom((name) => fields[name]);

describe("filling a form in from Word Drafts", () => {
  it("takes the first draft whole when the Learner wrote nothing", () => {
    expect(wordFromDrafts([NOUN, VERB], form({ term: "ramble" }), new Set())).toEqual(NOUN);
  });

  it("takes the draft for the part of speech picked, else the first", () => {
    expect(wordFromDrafts([NOUN, VERB], form({ partOfSpeech: "v" }), new Set()).meaning).toBe("đi dạo");
    expect(wordFromDrafts([NOUN, VERB], form({ partOfSpeech: "adj" }), new Set()).partOfSpeech).toBe("n");
  });

  it("keeps what the Learner wrote, but not what they emptied again", () => {
    const now = form({ term: "ramble", meaning: "đi lang thang", definition: "" });
    const word = wordFromDrafts([NOUN], now, new Set(["meaning", "definition"]));
    expect(word).toEqual({ ...NOUN, meaning: "đi lang thang" });
  });

  it("replaces a sentence the form started with, and its translation with it", () => {
    const now = form({ example: "He rambled on for hours." });
    expect(wordFromDrafts([NOUN], now, new Set())).toEqual(NOUN);
  });

  it("does not put the draft's translation under an example the Learner wrote", () => {
    const now = form({ example: "He rambled on for hours." });
    expect(wordFromDrafts([NOUN], now, new Set(["example"]))).toEqual({
      ...NOUN,
      example: "He rambled on for hours.",
      exampleTranslation: "",
    });
  });
});
