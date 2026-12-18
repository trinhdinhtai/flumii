import { describe, expect, it } from "vitest";
import {
  PersonalWordInputError,
  PersonalWordNotFoundError,
  WordExistsError,
  WordListNotFoundError,
  WordNotFoundError,
} from ".";
import {
  createTestCore,
  deckFile as deck,
  wordInput,
} from "./testing";

const now = new Date("2026-12-07T01:00:00Z");

/** A Personal Word as a Learner types it: only term, part of speech and meaning. */
function personal(term: string, overrides: Record<string, string> = {}) {
  return { term, partOfSpeech: "n", meaning: `nghĩa của ${term}`, ...overrides };
}

async function setup() {
  const test = await createTestCore({ now });
  await test.importDecks(deck("hop-hanh", ["agenda", "minutes", "memo"]));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const [saved] = await test.core.wordLists(learner.id);
  const work = await test.core.createWordList(learner.id, "Công việc");

  /** The terms of the Learner's list `listId`, newest saved first. */
  async function terms(listId = work, learnerId = learner.id) {
    return (await test.core.wordList(learnerId, listId))!.words.map((w) => w.term);
  }

  /** The id of the Library Word `term` of the Deck. */
  async function getWordId(term: string) {
    const { words } = (await test.core.getCuratedDeck("hop-hanh"))!;
    return words.find((w) => w.term === term)!.id;
  }

  return { ...test, learner, saved: saved.id, work, terms, getWordId };
}

describe("Personal Words", () => {
  it("adds a Word the library does not have to one of the Learner's lists", async () => {
    const { core, learner, work } = await setup();

    await core.addPersonalWord(learner.id, work, personal("  onboarding ", { meaning: "hội nhập" }));

    const list = await core.wordList(learner.id, work);
    expect(list!.words).toMatchObject([
      {
        term: "onboarding",
        partOfSpeech: "n",
        meaning: "hội nhập",
        ipaUk: "",
        example: "",
        personal: true,
        learned: false,
      },
    ]);
  });

  it("keeps a Definition, tidied, in English and in Vietnamese, or none when left out", async () => {
    const { core, learner, work } = await setup();

    await core.addPersonalWord(
      learner.id,
      work,
      personal("onboarding", {
        definition: " the process of  helping a new employee settle in ",
        definitionTranslation: "quá trình giúp nhân viên mới hoà nhập",
      }),
    );
    await core.addPersonalWord(learner.id, work, personal("kickoff"));

    expect((await core.wordList(learner.id, work))!.words).toMatchObject([
      { term: "kickoff", definition: "", definitionTranslation: "" },
      {
        term: "onboarding",
        definition: "the process of helping a new employee settle in",
        definitionTranslation: "quá trình giúp nhân viên mới hoà nhập",
      },
    ]);
  });

  it("refuses a Definition longer than 200 characters", async () => {
    const { core, learner, work } = await setup();

    const error = await core
      .addPersonalWord(
        learner.id,
        work,
        personal("onboarding", { definition: "a".repeat(201), definitionTranslation: "b".repeat(200) }),
      )
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PersonalWordInputError);
    expect((error as PersonalWordInputError).fields).toEqual(["definition"]);
  });

  it("refuses a Word without a term, a known part of speech or a meaning", async () => {
    const { core, learner, work } = await setup();

    const error = await core
      .addPersonalWord(learner.id, work, { term: " ", partOfSpeech: "xyz", meaning: "" })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PersonalWordInputError);
    expect((error as PersonalWordInputError).fields).toEqual(["term", "partOfSpeech", "meaning"]);
  });

  it("offers the Library Word instead when the library has the same term and part of speech", async () => {
    const { core, learner, work, terms } = await setup();

    const error = await core
      .addPersonalWord(learner.id, work, personal("AGENDA"))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(WordExistsError);
    expect(error).toMatchObject({ mine: false, word: { term: "agenda", partOfSpeech: "n" } });
    expect(await terms()).toEqual([]);
  });

  it("offers the Learner's own Personal Word instead of writing it twice", async () => {
    const { core, learner, work, saved } = await setup();
    const first = await core.addPersonalWord(learner.id, work, personal("onboarding"));

    const error = await core
      .addPersonalWord(learner.id, saved, personal("Onboarding"))
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ mine: true, word: { id: first } });
  });

  it("keeps Personal Words to their Learner: another may write the same one", async () => {
    const { core, learner, work, signUp, terms } = await setup();
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    const [theirs] = await core.wordLists(other.id);
    const mine = await core.addPersonalWord(learner.id, work, personal("onboarding"));

    const copy = await core.addPersonalWord(other.id, theirs.id, personal("onboarding"));

    expect(copy).not.toBe(mine);
    expect(await terms(theirs.id, other.id)).toEqual(["onboarding"]);
    await expect(core.saveWord(other.id, mine)).rejects.toThrow(WordNotFoundError);
    await expect(core.addPersonalWord(other.id, work, personal("kickoff"))).rejects.toThrow(
      WordListNotFoundError,
    );
  });

  it("lets no other Learner learn or put off someone's Personal Word", async () => {
    const { core, learner, work, signUp } = await setup();
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    const mine = await core.addPersonalWord(learner.id, work, personal("onboarding"));

    await expect(core.markWordKnown(other.id, mine)).rejects.toThrow();
    await expect(core.finishLesson(other.id, [{ wordId: mine, missed: false }])).rejects.toThrow();
    await expect(core.skipWord(other.id, mine)).rejects.toThrow();
    expect((await core.progress(other.id)).learnedWordCount).toBe(0);

    await core.markWordKnown(learner.id, mine);
    expect((await core.wordList(learner.id, work))!.words).toMatchObject([{ learned: true }]);
  });

  it("stays out of the Word Library: an Operator can still write the same Library Word", async () => {
    const { core, learner, work, signInOperator } = await setup();
    await core.addPersonalWord(learner.id, work, personal("onboarding"));
    const operator = await signInOperator();

    expect(await operator.findLibraryWord("onboarding", "n")).toBeNull();
    await expect(
      operator.addNewWordToDeck("hop-hanh", wordInput("onboarding")),
    ).resolves.toEqual(expect.any(String));
  });

  it("never goes into a Curated Deck", async () => {
    const { core, learner, work, signInOperator } = await setup();
    const mine = await core.addPersonalWord(learner.id, work, personal("onboarding"));
    const operator = await signInOperator();

    await expect(operator.addWordToDeck("hop-hanh", mine)).rejects.toThrow();
    expect((await operator.deckWords("hop-hanh")).map((w) => w.term)).not.toContain(
      "onboarding",
    );
  });

  describe("editing and deleting", () => {
    it("edits a Personal Word, tidied, and keeps its Card", async () => {
      const { core, learner, work } = await setup();
      const id = await core.addPersonalWord(learner.id, work, personal("onbording"));
      await core.markWordKnown(learner.id, id);

      await core.editPersonalWord(
        learner.id,
        id,
        personal(" onboarding ", { meaning: "hội nhập", ipaUk: "/ˈɒnbɔːdɪŋ/" }),
      );

      expect((await core.wordList(learner.id, work))!.words).toMatchObject([
        { id, term: "onboarding", meaning: "hội nhập", ipaUk: "/ˈɒnbɔːdɪŋ/", learned: true },
      ]);
      expect(await core.reviewHistory(learner.id, id)).toHaveLength(1);
    });

    it("adds, changes and clears a Definition, and refuses one too long", async () => {
      const { core, learner, work } = await setup();
      const id = await core.addPersonalWord(learner.id, work, personal("onboarding"));
      const definitions = async () => {
        const [{ definition, definitionTranslation }] = (await core.wordList(learner.id, work))!.words;
        return [definition, definitionTranslation];
      };

      await core.editPersonalWord(learner.id, id, personal("onboarding", { definition: "settling in" }));
      expect(await definitions()).toEqual(["settling in", ""]);

      await core.editPersonalWord(
        learner.id,
        id,
        personal("onboarding", { definition: "settling in", definitionTranslation: " hoà  nhập " }),
      );
      expect(await definitions()).toEqual(["settling in", "hoà nhập"]);

      await expect(
        core.editPersonalWord(learner.id, id, personal("onboarding", { definitionTranslation: "b".repeat(201) })),
      ).rejects.toMatchObject({ fields: ["definitionTranslation"] });

      await core.editPersonalWord(learner.id, id, personal("onboarding"));
      expect(await definitions()).toEqual(["", ""]);
    });

    it("refuses an edit into a Word the library or the Learner has", async () => {
      const { core, learner, work } = await setup();
      const id = await core.addPersonalWord(learner.id, work, personal("onboarding"));
      await core.addPersonalWord(learner.id, work, personal("kickoff"));

      await expect(core.editPersonalWord(learner.id, id, personal("memo"))).rejects.toMatchObject(
        { mine: false },
      );
      await expect(
        core.editPersonalWord(learner.id, id, personal("Kickoff")),
      ).rejects.toMatchObject({ mine: true });
      await expect(
        core.editPersonalWord(learner.id, id, personal("ONBOARDING")),
      ).resolves.toBeUndefined();
    });

    it("deletes a Personal Word with its Card, from every list", async () => {
      const { core, learner, work, saved, terms } = await setup();
      const id = await core.addPersonalWord(learner.id, work, personal("onboarding"));
      await core.saveWord(learner.id, id, saved);
      await core.markWordKnown(learner.id, id);

      await core.deletePersonalWord(learner.id, id);

      expect(await terms(work)).toEqual([]);
      expect(await terms(saved)).toEqual([]);
      expect(await core.reviewHistory(learner.id, id)).toEqual([]);
      expect((await core.progress(learner.id)).learnedWordCount).toBe(0);
    });

    it("lets no other Learner edit or delete it, nor touch a Library Word", async () => {
      const { core, learner, work, signUp, getWordId } = await setup();
      const other = await core.ensureLearner(await signUp("minh@example.com"));
      const id = await core.addPersonalWord(learner.id, work, personal("onboarding"));

      await expect(core.editPersonalWord(other.id, id, personal("hacked"))).rejects.toThrow(
        PersonalWordNotFoundError,
      );
      await expect(core.deletePersonalWord(other.id, id)).rejects.toThrow(
        PersonalWordNotFoundError,
      );
      await expect(
        core.deletePersonalWord(learner.id, await getWordId("agenda")),
      ).rejects.toThrow(PersonalWordNotFoundError);
      expect((await core.wordList(learner.id, work))!.words).toMatchObject([
        { term: "onboarding" },
      ]);
    });
  });

  describe("a Library Word the Learner has a Personal Word for", () => {
    /**
     * The Learner writes "onboarding" as a Personal Word, then an Operator
     * adds the same Word to the library and the Deck.
     */
    async function laterInLibrary() {
      const test = await setup();
      await test.core.addPersonalWord(test.learner.id, test.work, personal("Onboarding"));
      const operator = await test.signInOperator();
      const libraryId = await operator.addNewWordToDeck("hop-hanh", wordInput("onboarding"));
      return { ...test, libraryId };
    }

    it("is not offered in the Learner's Learn Sessions", async () => {
      const { core, learner, signUp } = await laterInLibrary();
      const other = await core.ensureLearner(await signUp("minh@example.com"));

      const session = await core.learnSession(learner.id, "hop-hanh");
      expect(session!.words.map((w) => w.term)).toEqual(["agenda", "minutes", "memo"]);
      const theirs = await core.learnSession(other.id, "hop-hanh");
      expect(theirs!.words.map((w) => w.term)).toContain("onboarding");
    });

    it("counts as learned in the Deck's progress", async () => {
      const { core, learner, getWordId } = await laterInLibrary();
      for (const term of ["agenda", "minutes", "memo"]) {
        await core.markWordKnown(learner.id, await getWordId(term));
      }

      const words = await core.deckWordsFor(learner.id, "hop-hanh");
      expect(words!.find((w) => w.term === "onboarding")!.status).toBe("learned");
      expect(await core.learnedWordCounts(learner.id, {})).toEqual({ "hop-hanh": 4 });
      // Every Word is learned, so the Deck is no longer in progress.
      expect(await core.decksInProgress(learner.id)).toEqual([]);
    });

    it("counts as learned in the Learner's Word Lists, while the Personal Word itself does not", async () => {
      const { core, learner, saved, libraryId } = await laterInLibrary();
      await core.saveWord(learner.id, libraryId, saved);

      const list = await core.wordList(learner.id, saved);
      expect(list!.words).toMatchObject([{ id: libraryId, personal: false, learned: true }]);
      const work = await core.wordList(learner.id, (await core.wordLists(learner.id))[1].id);
      expect(work!.words).toMatchObject([{ personal: true, learned: false }]);
    });
  });
});
