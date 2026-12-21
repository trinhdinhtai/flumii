import { describe, expect, it } from "vitest";
import {
  LibraryWordExistsError,
  LibraryWordInputError,
  NotOperatorError,
  WordInDeckError,
} from ".";
import { createTestCore, deckFile, wordInput } from "./testing";

const now = new Date("2026-11-30T01:00:00Z");

/** An Operator with the published Deck "hop-hanh" and an empty draft Deck. */
async function setup() {
  const test = await createTestCore({ now });
  await test.importDecks(deckFile("hop-hanh", ["agenda", "minutes"]));
  const operator = await test.signInOperator();
  const draft = await operator.createDraftDeck("toeic", {
    level: "550-784",
    topicKey: "an-uong",
  });
  /** The terms of the Deck `slug`, in Deck order. */
  const terms = async (slug: string) =>
    (await operator.deckWords(slug)).map((w) => w.term);
  /** The id of the Library Word `term` (a noun) in the Deck "hop-hanh". */
  const idOf = async (term: string) =>
    (await operator.deckWords("hop-hanh")).find((w) => w.term === term)!.id;
  /**
   * A new Learner who has learned the first Word of "hop-hanh", `term`, in a
   * lesson, so has a Card for it. Returns the Learner's id.
   */
  async function learnerWithCard(term: string) {
    const { core } = test;
    const learner = await core.ensureLearner(await test.signUp(`${term}@example.com`));
    const [first] = (await core.learnSession(learner.id, "hop-hanh"))!.words;
    expect(first.term).toBe(term);
    await core.finishLesson(learner.id, [{ wordId: first.id, missed: false }]);
    return learner.id;
  }
  return { ...test, operator, draft, terms, idOf, learnerWithCard };
}

describe("Operator managing the Words of a Curated Deck", () => {
  it("is refused to a Learner", async () => {
    const { core, signUp } = await setup();
    const userId = await signUp("lan@example.com");

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
    for (const action of [
      "deckWords",
      "findLibraryWord",
      "addWordToDeck",
      "addNewWordToDeck",
      "removeWordFromDeck",
      "moveWordInDeck",
    ]) {
      expect(core).not.toHaveProperty(action);
    }
  });

  it("adds a Library Word another Deck has, at the end, sharing the one Word", async () => {
    const { operator, draft, terms, idOf } = await setup();
    const agenda = await idOf("agenda");

    await operator.addWordToDeck(draft, agenda);
    await operator.addWordToDeck(draft, await idOf("minutes"));

    expect(await terms(draft)).toEqual(["agenda", "minutes"]);
    expect((await operator.deckWords(draft))[0]).toEqual({
      id: agenda,
      ...wordInput("agenda"),
      audioUk: null,
      audioUs: null,
    });
  });

  it("refuses a Word the Deck has already", async () => {
    const { operator, terms, idOf } = await setup();

    await expect(
      operator.addWordToDeck("hop-hanh", await idOf("agenda")),
    ).rejects.toThrow(WordInDeckError);
    expect(await terms("hop-hanh")).toEqual(["agenda", "minutes"]);
  });

  it("offers the Library Word with the same term, whatever its case and spaces, and part of speech", async () => {
    const { operator, idOf } = await setup();

    expect(await operator.findLibraryWord("  AGENDA ", "n")).toEqual({
      id: await idOf("agenda"),
      ...wordInput("agenda"),
      audioUk: null,
      audioUs: null,
    });
    expect(await operator.findLibraryWord("agenda", "v")).toBeNull();
    expect(await operator.findLibraryWord("schedule", "n")).toBeNull();
  });

  it("writes a new Library Word into a Deck, tidied, for other Decks to reuse", async () => {
    const { operator, draft } = await setup();

    const id = await operator.addNewWordToDeck(draft, {
      ...wordInput("schedule"),
      term: "  set   up ",
      partOfSpeech: "phrasal verb",
      meaning: " sắp xếp ",
    });

    const word = {
      id,
      ...wordInput("schedule"),
      audioUk: null,
      audioUs: null,
      term: "set up",
      partOfSpeech: "phrasal verb",
      meaning: "sắp xếp",
    };
    expect(await operator.deckWords(draft)).toEqual([word]);
    expect(await operator.findLibraryWord("Set Up", "phrasal verb")).toEqual(word);
  });

  it("refuses to write a Word the library has, and offers that Word instead", async () => {
    const { operator, draft, terms, idOf } = await setup();

    const adding = operator.addNewWordToDeck(draft, {
      ...wordInput("Agenda"),
      meaning: "chương trình họp",
    });

    await expect(adding).rejects.toThrow(LibraryWordExistsError);
    await expect(adding).rejects.toMatchObject({
      word: { id: await idOf("agenda"), meaning: "nghĩa của agenda" },
    });
    expect(await terms(draft)).toEqual([]);
  });

  it("refuses a new Word with a blank field or an unknown part of speech", async () => {
    const { operator, draft, terms } = await setup();

    const adding = operator.addNewWordToDeck(draft, {
      ...wordInput("schedule"),
      partOfSpeech: "noun",
      example: "  ",
      definitionTranslation: "",
    });

    await expect(adding).rejects.toThrow(LibraryWordInputError);
    await expect(adding).rejects.toMatchObject({
      fields: ["partOfSpeech", "example", "definitionTranslation"],
    });
    expect(await terms(draft)).toEqual([]);
  });

  it("removes a Word from a Deck, leaving the library, other Decks and Learners' Cards as they were", async () => {
    const { core, operator, draft, terms, idOf, learnerWithCard } = await setup();
    const agenda = await idOf("agenda");
    await operator.addWordToDeck(draft, agenda);
    const learner = await learnerWithCard("agenda");
    const history = await core.reviewHistory(learner, agenda);

    await operator.removeWordFromDeck("hop-hanh", agenda);

    expect(await terms("hop-hanh")).toEqual(["minutes"]);
    expect(await terms(draft)).toEqual(["agenda"]);
    expect(await operator.findLibraryWord("agenda", "n")).toMatchObject({ id: agenda });
    expect(history).toHaveLength(1);
    expect(await core.reviewHistory(learner, agenda)).toEqual(history);
  });

  it("keeps a removed Word's Card in Daily Review once it falls due", async () => {
    const { core, clock, operator, idOf, learnerWithCard } = await setup();
    const agenda = await idOf("agenda");
    const learner = await learnerWithCard("agenda");
    await operator.removeWordFromDeck("hop-hanh", agenda);
    await operator.removeWordFromDeck("hop-hanh", await idOf("minutes"));

    clock.set(new Date("2026-12-30T01:00:00Z"));

    expect(await core.dailyReview(learner)).toMatchObject({
      dueCount: 1,
      next: { wordId: agenda },
    });
  });

  it("moves a Word to another place in its Deck, even after a Word was removed", async () => {
    const { operator, draft, terms } = await setup();
    const ids: Record<string, string> = {};
    for (const term of ["a", "b", "c", "d"]) {
      ids[term] = await operator.addNewWordToDeck(draft, wordInput(term));
    }
    await operator.removeWordFromDeck(draft, ids.b);

    await operator.moveWordInDeck(draft, ids.d, 0);
    expect(await terms(draft)).toEqual(["d", "a", "c"]);

    await operator.moveWordInDeck(draft, ids.d, 1);
    expect(await terms(draft)).toEqual(["a", "d", "c"]);

    await operator.moveWordInDeck(draft, ids.a, 2);
    expect(await terms(draft)).toEqual(["d", "c", "a"]);

    await expect(operator.moveWordInDeck(draft, ids.a, 3)).rejects.toThrow();
    await expect(operator.moveWordInDeck(draft, ids.b, 0)).rejects.toThrow();
    expect(await terms(draft)).toEqual(["d", "c", "a"]);
  });
});
