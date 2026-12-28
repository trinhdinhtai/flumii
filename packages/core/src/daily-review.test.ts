import { describe, expect, it } from "vitest";
import { createTestCore, deckFile as deck } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7): their day starts at 17:00 UTC.
const morning = new Date("2026-11-30T01:00:00Z"); // 08:00 in Hà Nội

function minutesLater(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

/** `count` terms named `${prefix}1`, `${prefix}2`, … */
function terms(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
}

/**
 * How a Word became a Card in a Learn Session: Biết rồi (first review Quá
 * dễ), or a lesson where it was remembered (Đã nhớ) or missed (Quên rồi).
 */
type Learned = "known" | "remembered" | "missed";

async function setup(decks = [deck("hop-hanh", terms("meeting", 3))]) {
  const test = await createTestCore({ now: morning });
  await test.importDecks(...decks);
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));

  /** Word ids of the terms learned so far. */
  const wordIds = new Map<string, string>();

  /** Makes the Words `learnedTerms` of the Deck `slug` Cards, as `how` says. */
  async function learn(learnedTerms: string[], how: Learned, slug = "hop-hanh") {
    const { words } = (await test.core.getCuratedDeck(slug))!;
    const ids = learnedTerms.map((term) => {
      const id = words.find((w) => w.term === term)!.id;
      wordIds.set(term, id);
      return id;
    });
    if (how === "known") {
      for (const id of ids) await test.core.markWordKnown(learner.id, id);
    } else {
      await test.core.finishLesson(
        learner.id,
        ids.map((wordId) => ({ wordId, missed: how === "missed" })),
      );
    }
  }

  /** Rates whatever Daily Review shows next and returns its term. */
  async function rateNext(rating: "again" | "hard" | "good" | "easy") {
    const { next } = await test.core.dailyReview(learner.id);
    if (!next) throw new Error("Daily Review is done");
    await test.core.rate(learner.id, next.wordId, rating);
    return next.word.term;
  }

  /** Moves the clock to when the Card for `term` is due. */
  async function waitUntilDue(term: string) {
    const history = await test.core.reviewHistory(learner.id, wordIds.get(term)!);
    test.clock.set(history.at(-1)!.after.dueAt);
  }

  return { ...test, learner, learn, rateNext, waitUntilDue, wordIds };
}

describe("Daily Review", () => {
  it("has nothing for a Learner without Cards, however many Words their Decks have", async () => {
    const { core, learner } = await setup();

    expect(await core.dailyReview(learner.id)).toEqual({
      dueCount: 0,
      next: null,
      waiting: null,
      canUndo: false,
    });
  });

  it("shows a due Card with everything on both sides of the Card", async () => {
    const { core, learner, learn, waitUntilDue } = await setup();
    await learn(["meeting1"], "remembered");
    await waitUntilDue("meeting1");

    expect(await core.dailyReview(learner.id)).toEqual({
      dueCount: 1,
      next: {
        wordId: expect.any(String),
        intervals: expect.any(Object),
        word: {
          term: "meeting1",
          partOfSpeech: "n",
          meaning: "nghĩa của meeting1",
          ipaUk: "/meeting1/",
          ipaUs: "/meeting1-us/",
          audioUk: null,
          audioUs: null,
          definition: "a word for meeting1",
          definitionTranslation: "một từ chỉ meeting1",
          example: "This is the meeting1.",
          exampleTranslation: "Đây là meeting1.",
        },
      },
      waiting: null,
      canUndo: false,
    });
  });

  it("never brings in new Words: those come through Learn Sessions only", async () => {
    const { core, learner, learn, waitUntilDue } = await setup();
    await learn(["meeting1"], "remembered");
    await waitUntilDue("meeting1");

    expect(await core.dailyReview(learner.id)).toMatchObject({ dueCount: 1 });
    const meeting2 = (await core.getCuratedDeck("hop-hanh"))!.words[1];
    await expect(core.rate(learner.id, meeting2.id, "good")).rejects.toThrow("is not due today");
  });

  it("brings a Word missed in its lesson back today, once its step is up", async () => {
    const { core, clock, learner, learn, rateNext } = await setup();
    await learn(["meeting1", "meeting2"], "missed");

    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 0,
      next: null,
      waiting: { count: 2, nextIn: 60_000 },
    });

    clock.set(minutesLater(morning, 2));
    expect(await rateNext("good")).toBe("meeting1");
    expect(await rateNext("good")).toBe("meeting2");
  });

  it("logs every rating with the FSRS state before and after", async () => {
    const { core, clock, learner, learn, rateNext, wordIds } = await setup();
    await learn(["meeting1"], "missed");

    clock.set(minutesLater(morning, 1));
    await rateNext("good");

    expect(await core.reviewHistory(learner.id, wordIds.get("meeting1")!)).toMatchObject([
      {
        rating: "again",
        reviewedAt: morning,
        before: { scheduleStatus: "new", reps: 0 },
        after: { scheduleStatus: "learning", reps: 1, dueAt: minutesLater(morning, 1) },
      },
      {
        rating: "good",
        reviewedAt: minutesLater(morning, 1),
        before: { scheduleStatus: "learning", reps: 1 },
        // A Card's first Daily Review rated Đã nhớ graduates it, 2 days away.
        after: { scheduleStatus: "review", reps: 2, scheduledDays: 2 },
      },
    ]);
  });

  it("finishes the day once every Card has left its learning steps", async () => {
    const { core, clock, learner, learn, rateNext } = await setup();
    await learn(["meeting1"], "missed");

    clock.set(minutesLater(morning, 15));
    await rateNext("again");
    clock.set(minutesLater(morning, 30));
    await rateNext("good");

    expect(await core.dailyReview(learner.id)).toEqual({
      dueCount: 0,
      next: null,
      waiting: null,
      canUndo: true,
    });
  });

  it("schedules a Card marked Biết rồi days away, not later today", async () => {
    const { core, clock, learner, learn, wordIds } = await setup();
    await learn(["meeting1"], "known");

    const [{ after }] = await core.reviewHistory(learner.id, wordIds.get("meeting1")!);
    expect(after.scheduleStatus).toBe("review");
    expect(after.scheduledDays).toBeGreaterThanOrEqual(2);

    clock.set(new Date("2026-11-30T16:59:00Z")); // 23:59, still today
    expect((await core.dailyReview(learner.id)).next).toBeNull();

    clock.set(after.dueAt);
    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 1,
      next: { word: { term: "meeting1" } },
    });
  });

  it("reviews every Card due today, with no limit", async () => {
    const words = terms("w", 12);
    const { core, learner, learn, rateNext, waitUntilDue } = await setup([
      deck("hop-hanh", words),
    ]);
    await learn(words, "known");
    await waitUntilDue("w12");

    expect((await core.dailyReview(learner.id)).dueCount).toBe(12);
    for (let i = 0; i < 12; i++) await rateNext("easy");
    expect((await core.dailyReview(learner.id)).next).toBeNull();
  });

  it("brings a reviewed Card rated Quên back through relearning once its step is up", async () => {
    const { core, clock, learner, learn, rateNext, waitUntilDue, wordIds } = await setup([
      deck("hop-hanh", ["agenda", "minutes"]),
    ]);
    await learn(["agenda", "minutes"], "known");
    await waitUntilDue("minutes");

    expect(await rateNext("again")).toBe("agenda");
    const [, relearn] = await core.reviewHistory(learner.id, wordIds.get("agenda")!);
    expect(relearn.after).toMatchObject({ state: 3, lapses: 1 });

    expect(await rateNext("easy")).toBe("minutes");
    expect((await core.dailyReview(learner.id)).next).toBeNull();
    clock.set(relearn.after.dueAt);
    expect(await rateNext("good")).toBe("agenda");
  });

  it("counts a Card rated Quên rồi as waiting, not due, until its 10 phút are up", async () => {
    const { core, clock, learner, learn, rateNext, waitUntilDue } = await setup();
    await learn(["meeting1", "meeting2"], "remembered");
    await waitUntilDue("meeting2");
    const reviewAt = clock.now();
    expect(await core.dailyReview(learner.id)).toMatchObject({ dueCount: 2, waiting: null });

    await rateNext("again");
    const tenMinutes = minutesLater(reviewAt, 10);
    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 1,
      next: { word: { term: "meeting2" } },
      waiting: { count: 1, nextIn: 10 * 60_000, lastDueAt: tenMinutes },
    });

    clock.set(tenMinutes);
    expect(await core.dailyReview(learner.id)).toMatchObject({ dueCount: 2, waiting: null });
  });

  it("reviews waiting Cards ahead of time when asked, each once", async () => {
    const { core, clock, learner, learn } = await setup();
    await learn(["meeting1", "meeting2"], "missed");
    const aheadTo = (await core.dailyReview(learner.id)).waiting!.lastDueAt;

    for (const [term, dueCount] of [["meeting1", 2], ["meeting2", 1]] as const) {
      clock.set(new Date(clock.now().getTime() + 1000));
      const { next, ...review } = await core.dailyReview(learner.id, { aheadTo });
      expect(review.dueCount).toBe(dueCount);
      expect(next!.word.term).toBe(term);
      await core.rate(learner.id, next!.wordId, "again");
    }

    expect(await core.dailyReview(learner.id, { aheadTo })).toMatchObject({
      dueCount: 0,
      next: null,
      waiting: { count: 2 },
    });
  });

  it("gives a Learner one Card for a Word that two Decks share", async () => {
    const { core, learner, learn, waitUntilDue } = await setup([
      deck("hop-hanh", ["meeting"]),
      deck("cong-so", ["meeting"]),
    ]);
    await learn(["meeting"], "remembered");
    await waitUntilDue("meeting");

    expect(await core.dailyReview(learner.id)).toMatchObject({
      dueCount: 1,
      next: { word: { term: "meeting" } },
    });
    expect(await core.progress(learner.id)).toMatchObject({ learnedWordCount: 1 });
  });

  describe("first review", () => {
    const minute = 60_000;
    const day = 24 * 60 * minute;
    const firstIntervals = { again: 10 * minute, hard: day, good: 2 * day, easy: 7 * day };

    it.each(["remembered", "missed"] as const)(
      "offers 10 phút, 1 ngày, 2 ngày and 1 tuần the first time a Card %s comes up",
      async (how) => {
        const { core, learner, learn, waitUntilDue } = await setup();
        await learn(["meeting1"], how);
        await waitUntilDue("meeting1");

        expect((await core.dailyReview(learner.id)).next!.intervals).toEqual(firstIntervals);
      },
    );

    it("lets FSRS schedule the first Daily Review of a Card marked Biết rồi, never sooner than it waited", async () => {
      const { core, learner, learn, waitUntilDue, wordIds } = await setup();
      await learn(["meeting1"], "known");
      const [known] = await core.reviewHistory(learner.id, wordIds.get("meeting1")!);
      await waitUntilDue("meeting1");

      const { intervals } = (await core.dailyReview(learner.id)).next!;
      expect(intervals).not.toEqual(firstIntervals);
      expect(intervals.good).toBeGreaterThan(known.after.scheduledDays * day);
    });

    it.each(Object.entries(firstIntervals))(
      "brings the Card back %s after its first Rating",
      async (rating, interval) => {
        const { core, clock, learner, learn, rateNext, waitUntilDue, wordIds } = await setup();
        await learn(["meeting1"], "remembered");
        await waitUntilDue("meeting1");
        const reviewAt = clock.now();

        await rateNext(rating as keyof typeof firstIntervals);

        const [, first] = await core.reviewHistory(learner.id, wordIds.get("meeting1")!);
        expect(first.after.dueAt.getTime() - reviewAt.getTime()).toBe(interval);
      },
    );

    it("keeps a Card rated Quên rồi on the same waits, however often, until it graduates", async () => {
      const { core, clock, learner, learn, rateNext, waitUntilDue, wordIds } = await setup();
      await learn(["meeting1"], "remembered");
      await waitUntilDue("meeting1");

      for (let i = 0; i < 3; i++) {
        await rateNext("again");
        const history = await core.reviewHistory(learner.id, wordIds.get("meeting1")!);
        expect(history.at(-1)!.after.scheduleStatus).toBe("learning");
        clock.set(history.at(-1)!.after.dueAt);
        expect((await core.dailyReview(learner.id)).next!.intervals).toEqual(firstIntervals);
      }
    });

    it("offers the same waits to a Word missed in its lesson", async () => {
      const { core, clock, learner, learn, rateNext, waitUntilDue } = await setup();
      await learn(["meeting1"], "missed");
      await waitUntilDue("meeting1");
      await rateNext("again");
      clock.set(new Date(clock.now().getTime() + 10 * minute));

      expect((await core.dailyReview(learner.id)).next!.intervals).toEqual(firstIntervals);
    });

    it("offers the same waits again to a Card that lapses later on", async () => {
      const { core, clock, learner, learn, rateNext, waitUntilDue, wordIds } = await setup();
      await learn(["meeting1"], "remembered");
      await waitUntilDue("meeting1");
      await rateNext("good");
      await waitUntilDue("meeting1");
      expect((await core.dailyReview(learner.id)).next!.intervals).not.toEqual(firstIntervals);
      await rateNext("again");

      const history = await core.reviewHistory(learner.id, wordIds.get("meeting1")!);
      clock.set(history.at(-1)!.after.dueAt);
      expect((await core.dailyReview(learner.id)).next!.intervals).toEqual(firstIntervals);
    });

    it("graduates a Card rated Mơ hồ, Đã nhớ or Quá dễ first, then lets FSRS take over", async () => {
      const { core, clock, learner, learn, rateNext, waitUntilDue, wordIds } = await setup();
      await learn(["meeting1"], "remembered");
      await waitUntilDue("meeting1");
      await rateNext("good");

      const [, first] = await core.reviewHistory(learner.id, wordIds.get("meeting1")!);
      expect(first.after).toMatchObject({ scheduleStatus: "review", state: 2, scheduledDays: 2 });
      clock.set(first.after.dueAt);
      const { intervals } = (await core.dailyReview(learner.id)).next!;
      expect(intervals).not.toEqual(firstIntervals);
      expect(intervals.good).toBeGreaterThan(2 * day);
    });
  });

  describe("interval preview", () => {
    it("matches when the Card actually comes back after the Rating", async () => {
      const { core, clock, learner, learn, rateNext, wordIds } = await setup();
      await learn(["meeting1"], "known");
      const agenda = wordIds.get("meeting1")!;
      const [{ after }] = await core.reviewHistory(learner.id, agenda);
      const reviewAt = minutesLater(after.dueAt, 30);
      clock.set(reviewAt);

      const { next } = await core.dailyReview(learner.id);
      await rateNext("good");

      const [, second] = await core.reviewHistory(learner.id, agenda);
      expect(next!.intervals.good).toBe(second.after.dueAt.getTime() - reviewAt.getTime());
      const { again, hard, good, easy } = next!.intervals;
      expect(again).toBeLessThan(hard);
      expect(hard).toBeLessThan(good);
      expect(good).toBeLessThan(easy);
    });
  });

  describe("undo", () => {
    it("gives a Card back its FSRS state from before the Rating and puts it back in the queue", async () => {
      const { core, learner, learn, rateNext, waitUntilDue, wordIds } = await setup([
        deck("hop-hanh", ["agenda", "minutes"]),
      ]);
      await learn(["agenda", "minutes"], "known");
      await waitUntilDue("agenda");
      const agenda = wordIds.get("agenda")!;
      const history = await core.reviewHistory(learner.id, agenda);
      const before = await core.dailyReview(learner.id);
      await rateNext("again");

      expect(await core.undoLastRating(learner.id)).toBe(true);

      // Same intervals means the same FSRS state.
      expect(await core.dailyReview(learner.id)).toEqual(before);
      expect(await core.reviewHistory(learner.id, agenda)).toEqual(history);
    });

    it("takes back only the latest Rating, however often the Learner asks", async () => {
      const { core, learner, learn, rateNext, waitUntilDue } = await setup();
      await learn(["meeting1", "meeting2"], "known");
      await waitUntilDue("meeting2");
      await rateNext("easy");
      const afterFirst = await core.dailyReview(learner.id);
      await rateNext("easy");

      expect(await core.undoLastRating(learner.id)).toBe(true);
      expect(await core.undoLastRating(learner.id)).toBe(false);

      expect(await core.dailyReview(learner.id)).toEqual({ ...afterFirst, canUndo: false });
    });

    it("has nothing to take back before the first Rating, even after a lesson", async () => {
      const { core, learner, learn } = await setup();
      await learn(["meeting1"], "missed");

      expect((await core.dailyReview(learner.id)).canUndo).toBe(false);
      expect(await core.undoLastRating(learner.id)).toBe(false);
    });

    it("cannot take back a Rating from an earlier day", async () => {
      const { core, clock, learner, learn, rateNext, waitUntilDue, wordIds } = await setup();
      await learn(["meeting1"], "missed");
      await waitUntilDue("meeting1");
      await rateNext("good");

      clock.set(new Date("2026-11-30T17:00:00Z")); // midnight, the next day
      expect((await core.dailyReview(learner.id)).canUndo).toBe(false);
      expect(await core.undoLastRating(learner.id)).toBe(false);
      expect(await core.reviewHistory(learner.id, wordIds.get("meeting1")!)).toHaveLength(2);
    });
  });

  it("rejects a Card that is not due today", async () => {
    const { core, learner, learn, wordIds } = await setup();
    await learn(["meeting1"], "known");

    await expect(core.rate(learner.id, wordIds.get("meeting1")!, "good")).rejects.toThrow();
    expect(await core.reviewHistory(learner.id, wordIds.get("meeting1")!)).toHaveLength(1);
  });
});
