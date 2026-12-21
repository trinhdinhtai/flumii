import { describe, expect, it } from "vitest";
import { createTestCore, deckFile as deck, wordInput } from "./testing";

// 08:00 in Hà Nội, where Learners are by default.
const morning = new Date("2026-12-07T01:00:00Z");

async function setup() {
  const test = await createTestCore({ now: morning });
  await test.importDecks(deck("hop-hanh", ["agenda", "minutes", "memo", "deadline"]));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const work = await test.core.createWordList(learner.id, "Công việc");

  /** The id of the Library Word `term`. */
  async function wordId(term: string) {
    const { words } = (await test.core.getCuratedDeck("hop-hanh"))!;
    return words.find((w) => w.term === term)!.id;
  }

  /** Saves the Library Words `terms` to the list "Công việc", in that order. */
  async function save(...terms: string[]) {
    for (const [i, term] of terms.entries()) {
      // A minute apart, so the list holds them newest saved first.
      test.clock.set(new Date(morning.getTime() + i * 60_000));
      await test.core.saveWord(learner.id, await wordId(term), work);
    }
  }

  /** The terms the Learner can still sort in the list "Công việc", in order. */
  async function termsLeft() {
    const session = await test.core.wordListLearnSession(learner.id, work);
    return session!.words.map((w) => w.term);
  }

  return { ...test, learner, work, wordId, save, termsLeft };
}

describe("Learn Session on a Word List", () => {
  it("offers the Words of the list the Learner has no Card for, newest saved first", async () => {
    const { save, termsLeft } = await setup();

    await save("agenda", "minutes", "memo");

    expect(await termsLeft()).toEqual(["memo", "minutes", "agenda"]);
  });

  it("offers the Learner's Personal Words too", async () => {
    const { core, learner, work, save, termsLeft } = await setup();
    await save("agenda");

    await core.addPersonalWord(learner.id, work, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });

    expect(await termsLeft()).toEqual(["onboarding", "agenda"]);
  });

  it("leaves out Words learned anywhere, and puts Words put off (Để sau) last", async () => {
    const { core, learner, wordId, save, termsLeft } = await setup();
    await save("agenda", "minutes", "memo");

    await core.finishLesson(learner.id, [{ wordId: await wordId("memo"), missed: false }]);
    await core.skipWord(learner.id, await wordId("minutes"));

    expect(await termsLeft()).toEqual(["agenda", "minutes"]);
  });

  it("learns a Word of the list as in a Deck, counting toward the New Word Limit", async () => {
    const { core, learner, work, wordId, save, termsLeft } = await setup();
    await save("agenda", "minutes");

    await core.finishLesson(learner.id, [{ wordId: await wordId("agenda"), missed: false }]);

    expect(await termsLeft()).toEqual(["minutes"]);
    const session = await core.wordListLearnSession(learner.id, work);
    expect(session).toMatchObject({ newWordsLeftToday: 199, dueCount: 0 });
    // Learned in the list, so not offered in the Deck either.
    const inDeck = await core.learnSession(learner.id, "hop-hanh");
    expect(inDeck!.words.map((w) => w.term)).not.toContain("agenda");
  });

  it("has no session for a list that is not the Learner's", async () => {
    const { core, signUp, work } = await setup();
    const other = await core.ensureLearner(await signUp("minh@example.com"));

    expect(await core.wordListLearnSession(other.id, work)).toBeNull();
    expect(await core.wordListLearnSession(other.id, "khong-co")).toBeNull();
  });
});

describe("Practice on a Word List", () => {
  it("practices the Words of the list that are the Learner's Cards, newest saved first", async () => {
    const { core, learner, work, wordId, save } = await setup();
    await save("agenda", "minutes", "memo");
    await core.markWordKnown(learner.id, await wordId("agenda"));
    await core.finishLesson(learner.id, [{ wordId: await wordId("memo"), missed: true }]);

    const words = await core.wordListPracticeWords(learner.id, work);

    expect(words?.map((w) => w.term)).toEqual(["memo", "agenda"]);
  });

  it("practices a Library Word the Learner has a Personal Word for, as the list shows it learned", async () => {
    const { core, learner, work, signInOperator } = await setup();
    await core.addPersonalWord(learner.id, work, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });
    const operator = await signInOperator();
    const libraryId = await operator.addNewWordToDeck("hop-hanh", wordInput("onboarding"));
    await core.saveWord(learner.id, libraryId, work);

    const words = await core.wordListPracticeWords(learner.id, work);

    expect(words?.map((w) => w.id)).toEqual([libraryId]);
  });

  it("has nothing to practice in a list that is not the Learner's", async () => {
    const { core, signUp, work } = await setup();
    const other = await core.ensureLearner(await signUp("minh@example.com"));

    expect(await core.wordListPracticeWords(other.id, work)).toBeNull();
  });
});
