import { describe, expect, it } from "vitest";
import { NewWordLimitError } from ".";
import { createTestCore, deckFile as deck } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7): their day starts at 17:00 UTC.
const morning = new Date("2026-11-30T01:00:00Z"); // 08:00 in Hà Nội

async function setup(decks = [deck("hop-hanh", ["agenda", "minutes", "memo"])]) {
  const test = await createTestCore({ now: morning });
  await test.importDecks(...decks);
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));

  /** The terms the Learner can still sort in the Deck `slug`, in order. */
  async function termsLeft(slug = "hop-hanh") {
    const session = await test.core.learnSession(learner.id, slug);
    return session!.words.map((w) => w.term);
  }

  /** The id of the Word `term` of the Deck `slug`. */
  async function wordId(term: string, slug = "hop-hanh") {
    const { words } = (await test.core.getCuratedDeck(slug))!;
    return words.find((w) => w.term === term)!.id;
  }

  return { ...test, learner, termsLeft, wordId };
}

describe("Learn Session", () => {
  it("offers the Words of a Deck the Learner has no Card for, in Deck order", async () => {
    const { termsLeft } = await setup();

    expect(await termsLeft()).toEqual(["agenda", "minutes", "memo"]);
  });

  it("has no session for a Deck that is not published", async () => {
    const { core, learner } = await setup();

    expect(await core.learnSession(learner.id, "khong-co")).toBeNull();
  });

  describe("Biết rồi", () => {
    it("makes the Word a Card at once, its first review rated Quá dễ", async () => {
      const { core, learner, termsLeft, wordId } = await setup();
      const agenda = await wordId("agenda");

      await core.markWordKnown(learner.id, agenda);

      expect(await termsLeft()).toEqual(["minutes", "memo"]);
      expect(await core.reviewHistory(learner.id, agenda)).toMatchObject([
        { rating: "easy", reviewedAt: morning, before: { scheduleStatus: "new" } },
      ]);
    });

    it("can be taken back, putting the Word where it was in the session", async () => {
      const { core, learner, termsLeft, wordId } = await setup();
      const minutes = await wordId("minutes");
      await core.markWordKnown(learner.id, minutes);

      expect(await core.unmarkWordKnown(learner.id, minutes)).toBe(true);

      expect(await termsLeft()).toEqual(["agenda", "minutes", "memo"]);
      expect(await core.reviewHistory(learner.id, minutes)).toEqual([]);
    });

    it("cannot be taken back once the Card is reviewed, nor for a Card from a lesson", async () => {
      const { core, clock, learner, wordId } = await setup();
      const [agenda, minutes] = await Promise.all(["agenda", "minutes"].map((t) => wordId(t)));
      await core.markWordKnown(learner.id, agenda);
      await core.finishLesson(learner.id, [{ wordId: minutes, missed: false }]);
      clock.set(new Date("2027-11-30T01:00:00Z"));
      await core.rate(learner.id, agenda, "good");

      expect(await core.unmarkWordKnown(learner.id, agenda)).toBe(false);
      expect(await core.unmarkWordKnown(learner.id, minutes)).toBe(false);
      expect(await core.reviewHistory(learner.id, agenda)).toHaveLength(2);
      expect(await core.reviewHistory(learner.id, minutes)).toHaveLength(1);
    });
  });

  describe("Để sau", () => {
    it("puts the Word after every unsorted one, in that Learner's sessions only", async () => {
      const { core, learner, signUp, termsLeft, wordId } = await setup([
        deck("hop-hanh", ["agenda", "meeting", "memo"]),
        deck("cong-so", ["meeting", "office"]),
      ]);
      const other = await core.ensureLearner(await signUp("minh@example.com"));

      await core.skipWord(learner.id, await wordId("meeting"));

      expect(await termsLeft("hop-hanh")).toEqual(["agenda", "memo", "meeting"]);
      expect(await termsLeft("cong-so")).toEqual(["office", "meeting"]);
      const theirs = await core.learnSession(other.id, "cong-so");
      expect(theirs!.words.map((w) => w.term)).toEqual(["meeting", "office"]);
    });

    it("offers Words put off earlier first, and one put off again last", async () => {
      const { core, clock, learner, termsLeft, wordId } = await setup();

      await core.skipWord(learner.id, await wordId("agenda"));
      clock.set(new Date("2026-11-30T01:01:00Z"));
      await core.skipWord(learner.id, await wordId("minutes"));
      expect(await termsLeft()).toEqual(["memo", "agenda", "minutes"]);

      clock.set(new Date("2026-11-30T01:02:00Z"));
      await core.skipWord(learner.id, await wordId("agenda"));
      expect(await termsLeft()).toEqual(["memo", "minutes", "agenda"]);
    });
  });

  describe("a finished lesson", () => {
    it("makes each Word a Card: Đã nhớ when never missed, Quên rồi when missed", async () => {
      const { core, learner, termsLeft, wordId } = await setup();
      const [agenda, minutes] = await Promise.all(["agenda", "minutes"].map((t) => wordId(t)));

      await core.finishLesson(learner.id, [
        { wordId: agenda, missed: false },
        { wordId: minutes, missed: true },
      ]);

      expect(await termsLeft()).toEqual(["memo"]);
      const firstRating = async (id: string) =>
        (await core.reviewHistory(learner.id, id)).map((r) => r.rating);
      expect(await firstRating(agenda)).toEqual(["good"]);
      expect(await firstRating(minutes)).toEqual(["again"]);
    });

    it("makes the day a Studied Day", async () => {
      const { core, learner, wordId } = await setup();

      await core.finishLesson(learner.id, [
        { wordId: await wordId("agenda"), missed: true },
      ]);

      expect(await core.progress(learner.id)).toMatchObject({
        streak: 1,
        studiedToday: true,
      });
    });

    it("keeps a Card the Learner has already as it is, so a lesson sent twice counts once", async () => {
      const { core, learner, wordId } = await setup();
      const agenda = await wordId("agenda");
      const lesson = [{ wordId: agenda, missed: false }];
      await core.markWordKnown(learner.id, agenda);

      await core.finishLesson(learner.id, lesson);
      await core.finishLesson(learner.id, lesson);

      expect(await core.reviewHistory(learner.id, agenda)).toMatchObject([{ rating: "easy" }]);
      expect((await core.learnSession(learner.id, "hop-hanh"))!.newWordsLeftToday).toBe(200);
    });
  });

  describe("New Word Limit", () => {
    const terms = (count: number) => Array.from({ length: count }, (_, i) => `w${i + 1}`);

    /** Finishes a lesson on the first `count` Words the Deck still offers. */
    async function learn(test: Awaited<ReturnType<typeof setup>>, count: number) {
      const { words } = (await test.core.learnSession(test.learner.id, "nhieu"))!;
      await test.core.finishLesson(
        test.learner.id,
        words.slice(0, count).map((w) => ({ wordId: w.id, missed: false })),
      );
    }

    it("refuses the 201st Học of the day, and lets the Learner go on the next day", async () => {
      const test = await setup([deck("nhieu", terms(205))]);
      const { core, clock, learner } = test;
      for (let i = 0; i < 40; i++) await learn(test, 5);
      expect((await core.learnSession(learner.id, "nhieu"))!.newWordsLeftToday).toBe(0);

      await expect(learn(test, 1)).rejects.toThrow(NewWordLimitError);

      clock.set(new Date("2026-11-30T17:00:00Z")); // midnight in Hà Nội
      expect((await core.learnSession(learner.id, "nhieu"))!.newWordsLeftToday).toBe(200);
      await learn(test, 1);
    });

    it("does not count Biết rồi or Để sau", async () => {
      const test = await setup([deck("nhieu", terms(10))]);
      const { core, learner } = test;
      const { words } = (await core.learnSession(learner.id, "nhieu"))!;
      await core.markWordKnown(learner.id, words[0].id);
      await core.skipWord(learner.id, words[1].id);
      await learn(test, 3);

      expect((await core.learnSession(learner.id, "nhieu"))!.newWordsLeftToday).toBe(197);
    });
  });

  it("counts the Cards due today, so the Learner can be told to review first", async () => {
    const { core, learner, wordId } = await setup();
    await core.finishLesson(learner.id, [
      { wordId: await wordId("agenda"), missed: true },
      { wordId: await wordId("minutes"), missed: true },
    ]);

    expect((await core.learnSession(learner.id, "hop-hanh"))!.dueCount).toBe(2);
  });

  it("does not offer a Word learned in one Deck again in another Deck", async () => {
    const { core, learner, termsLeft, wordId } = await setup([
      deck("hop-hanh", ["agenda", "meeting"]),
      deck("cong-so", ["meeting", "office"]),
    ]);

    await core.markWordKnown(learner.id, await wordId("meeting"));

    expect(await termsLeft("cong-so")).toEqual(["office"]);
  });

  describe("Luyện lại", () => {
    it("practices the Words of a Deck that are the Learner's Cards, in Deck order", async () => {
      const { core, learner, wordId } = await setup();
      const [agenda, memo] = await Promise.all(["agenda", "memo"].map((t) => wordId(t)));
      await core.finishLesson(learner.id, [
        { wordId: memo, missed: false },
        { wordId: agenda, missed: true },
      ]);

      const words = await core.practiceWords(learner.id, "hop-hanh");

      expect(words?.map((w) => w.term)).toEqual(["agenda", "memo"]);
      expect(await core.practiceWords(learner.id, "khong-co")).toBeNull();
    });
  });

  describe("a Deck's Words", () => {
    it("are every Word of the Deck in Deck order, each Chưa học, Để sau or Đã học for the Learner", async () => {
      const { core, learner, wordId } = await setup();
      await core.skipWord(learner.id, await wordId("agenda"));
      await core.markWordKnown(learner.id, await wordId("memo"));

      const words = await core.deckWordsFor(learner.id, "hop-hanh");

      expect(words?.map((w) => [w.term, w.status])).toEqual([
        ["agenda", "later"],
        ["minutes", "new"],
        ["memo", "learned"],
      ]);
    });

    it("are Đã học once learned, even when put off (Để sau) before", async () => {
      const { core, learner, wordId } = await setup();
      const agenda = await wordId("agenda");
      await core.skipWord(learner.id, agenda);
      await core.finishLesson(learner.id, [{ wordId: agenda, missed: false }]);

      const words = await core.deckWordsFor(learner.id, "hop-hanh");

      expect(words?.[0]).toMatchObject({ term: "agenda", status: "learned" });
      expect(await core.deckWordsFor(learner.id, "khong-co")).toBeNull();
    });
  });

  describe("Decks in progress", () => {
    it("are the Decks the Learner has started and not learned every Word of, latest first", async () => {
      const { core, clock, learner, wordId } = await setup([
        deck("hop-hanh", ["agenda", "minutes"]),
        deck("email", ["inbox", "reply"]),
        deck("du-an", ["deadline"]),
        deck("cong-so", ["office"]),
      ]);
      expect(await core.decksInProgress(learner.id)).toEqual([]);

      await core.finishLesson(learner.id, [{ wordId: await wordId("agenda", "hop-hanh"), missed: false }]);
      clock.set(new Date("2026-11-30T02:00:00Z"));
      await core.skipWord(learner.id, await wordId("inbox", "email"));
      // Every Word of a Deck becoming a Card finishes it…
      await core.markWordKnown(learner.id, await wordId("deadline", "du-an"));
      // …but one put off is still to learn.
      clock.set(new Date("2026-11-30T03:00:00Z"));
      await core.skipWord(learner.id, await wordId("office", "cong-so"));

      expect(await core.decksInProgress(learner.id)).toEqual([
        expect.objectContaining({ slug: "cong-so", wordCount: 1, learnedCount: 0, leftCount: 1 }),
        expect.objectContaining({ slug: "email", wordCount: 2, learnedCount: 0, leftCount: 2 }),
        expect.objectContaining({ slug: "hop-hanh", wordCount: 2, learnedCount: 1, leftCount: 1 }),
      ]);
    });
  });
});
