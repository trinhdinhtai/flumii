import { describe, expect, it } from "vitest";
import { createTestCore, deckFile as deck, wordInput } from "./testing";

const now = new Date("2026-12-16T01:00:00Z");

/** A Learner whose Word Library holds `words`, given as terms or whole Words. */
async function setup(words: (string | ReturnType<typeof wordInput>)[]) {
  const test = await createTestCore({ now });
  await test.importDecks(
    deck("bo-tu", [], { words: words.map((w) => (typeof w === "string" ? wordInput(w) : w)) }),
  );
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const [saved] = await test.core.wordLists(learner.id);

  /** What the Learner finds for `text`, as "book (n)". */
  async function found(text: string, learnerId = learner.id) {
    const results = await test.core.lookUpWords(learnerId, text);
    return results.map((w) => `${w.term} (${w.partOfSpeech})`);
  }

  return { ...test, learner, saved: saved.id, found };
}

describe("Dictionary", () => {
  it("puts the exact term first, then terms starting with the text, then phrases with a word starting with it", async () => {
    const { found } = await setup([
      "check book",
      "bookshelf",
      "guest booking",
      "book",
      "bookcase",
      "booking",
      "notebook",
      "agenda",
    ]);

    expect(await found("book")).toEqual([
      "book (n)",
      "booking (n)",
      "bookcase (n)",
      "bookshelf (n)",
      "check book (n)",
      "guest booking (n)",
    ]);
  });

  it("gives the same term once for each part of speech", async () => {
    const { found } = await setup([
      wordInput("book", { partOfSpeech: "v" }),
      wordInput("book", { partOfSpeech: "n" }),
    ]);

    expect(await found("book")).toEqual(["book (n)", "book (v)"]);
  });

  it("gives at most 30 Words, the best matches", async () => {
    const terms = Array.from({ length: 31 }, (_, i) => `port${String(i + 10)}`);
    const { found } = await setup(terms);

    expect(await found("port")).toEqual(terms.slice(0, 30).map((term) => `${term} (n)`));
  });

  it("ignores case and extra spaces, in the text and in the term", async () => {
    const { found } = await setup(["check book", "English"]);

    expect(await found("  CHECK   Book ")).toEqual(["check book (n)"]);
    expect(await found("english")).toEqual(["English (n)"]);
  });

  it("takes % and _ as plain characters", async () => {
    const { found } = await setup(["agenda", "100% cotton"]);

    expect(await found("%")).toEqual([]);
    expect(await found("a_enda")).toEqual([]);
    expect(await found("100%")).toEqual(["100% cotton (n)"]);
  });

  it("finds nothing for a blank text", async () => {
    const { found } = await setup(["agenda"]);

    expect(await found("")).toEqual([]);
    expect(await found("   ")).toEqual([]);
  });

  it("finds nothing for a text the library does not have", async () => {
    const { found } = await setup(["agenda"]);

    expect(await found("onboarding")).toEqual([]);
    expect(await found("age\u0000nda")).toEqual([]);
  });

  it("finds Library Words in no published Deck", async () => {
    const { signInOperator, found } = await setup(["agenda"]);
    const operator = await signInOperator();

    await operator.hideCuratedDeck("bo-tu");

    expect(await found("agenda")).toEqual(["agenda (n)"]);
  });

  it("finds the Learner's own Personal Words, marked so, and never another Learner's", async () => {
    const { core, learner, saved, signUp, found } = await setup(["board"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await core.addPersonalWord(learner.id, saved, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });

    expect(await core.lookUpWords(learner.id, "onb")).toMatchObject([
      { term: "onboarding", meaning: "hội nhập", personal: true },
    ]);
    expect(await core.lookUpWords(learner.id, "board")).toMatchObject([
      { term: "board", personal: false },
    ]);
    expect(await found("onb", other.id)).toEqual([]);
  });

  it("says which of the Learner's lists hold each Word, and whether they learned it", async () => {
    const { core, learner, saved, signUp } = await setup(["memo", "memory"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    const work = await core.createWordList(learner.id, "Công việc");
    const [memo, memory] = await core.lookUpWords(learner.id, "memo");
    expect(memo).toMatchObject({ term: "memo", learned: false, listIds: [] });

    await core.saveWord(learner.id, memo.id, work);
    await core.saveWord(learner.id, memo.id);
    await core.finishLesson(learner.id, [{ wordId: memory.id, missed: false }]);

    expect(await core.lookUpWords(learner.id, "memo")).toMatchObject([
      { term: "memo", learned: false, listIds: [saved, work] },
      { term: "memory", learned: true, listIds: [] },
    ]);
    expect(await core.lookUpWords(other.id, "memo")).toMatchObject([
      { term: "memo", learned: false, listIds: [] },
      { term: "memory", learned: false, listIds: [] },
    ]);
  });
});
