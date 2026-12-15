import { describe, expect, it } from "vitest";
import { RATINGS, type Rating } from ".";
import { createTestCore, deckFile as deck } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7): their day starts at 17:00 UTC.
// 2026-11-30 is a Monday.
const mondayMorning = new Date("2026-11-30T01:00:00Z"); // 08:00 in Hà Nội

/** `count` terms named `${prefix}1`, `${prefix}2`, … */
function terms(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
}

async function setup(wordCount = 3) {
  const test = await createTestCore({ now: mondayMorning });
  await test.importDecks(deck("hop-hanh", terms("meeting", wordCount)));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const { words } = (await test.core.getCuratedDeck("hop-hanh"))!;

  /** Learns the first `count` Words of the Deck in a lesson, all remembered. */
  async function learnLesson(count: number) {
    await test.core.finishLesson(
      learner.id,
      words.slice(0, count).map((w) => ({ wordId: w.id, missed: false })),
    );
  }

  /** Rates whatever Daily Review shows next and returns the XP it earned. */
  async function rateNext(rating: Rating = "good") {
    const { next } = await test.core.dailyReview(learner.id);
    if (!next) throw new Error("Daily Review is done");
    return test.core.rate(learner.id, next.wordId, rating);
  }

  /** Moves the clock to when every Card of the Learner is due. */
  async function waitUntilAllDue() {
    let latest = 0;
    for (const w of words) {
      const last = (await test.core.reviewHistory(learner.id, w.id)).at(-1);
      if (last) latest = Math.max(latest, last.after.dueAt.getTime());
    }
    test.clock.set(new Date(latest));
  }

  const xp = () => test.core.xp(learner.id);

  return { ...test, learner, words, learnLesson, rateNext, waitUntilAllDue, xp };
}

describe("XP (lá) from Learn Session lessons", () => {
  it("gives 4 lá for each Word of a lesson", async () => {
    const { core, learner, words, xp } = await setup(5);

    const earned = await core.finishLesson(
      learner.id,
      words.map((w) => ({ wordId: w.id, missed: false })),
    );

    expect(earned).toBe(20);
    expect(await xp()).toEqual({ today: 20, week: 20, total: 20 });
  });

  it("gives a shorter lesson its share, missed Words included", async () => {
    const { core, learner, words, xp } = await setup(3);

    const earned = await core.finishLesson(learner.id, [
      { wordId: words[0].id, missed: true },
      { wordId: words[1].id, missed: false },
      { wordId: words[2].id, missed: true },
    ]);

    expect(earned).toBe(12);
    expect(await xp()).toEqual({ today: 12, week: 12, total: 12 });
  });

  it("gives nothing again when the same lesson is sent twice", async () => {
    const { core, learner, words, xp } = await setup(2);
    const lesson = words.map((w) => ({ wordId: w.id, missed: false }));
    await core.finishLesson(learner.id, lesson);

    expect(await core.finishLesson(learner.id, lesson)).toBe(0);

    expect(await xp()).toEqual({ today: 8, week: 8, total: 8 });
  });

  it("gives nothing for a Word marked Biết rồi, in the lesson or out of it", async () => {
    const { core, learner, words, xp } = await setup(3);
    await core.markWordKnown(learner.id, words[0].id);

    // The Word marked Biết rồi is their Card already, so only the other counts.
    const earned = await core.finishLesson(learner.id, [
      { wordId: words[0].id, missed: false },
      { wordId: words[1].id, missed: false },
    ]);

    expect(earned).toBe(4);
    expect(await xp()).toEqual({ today: 4, week: 4, total: 4 });
  });

  it("gives nothing for Practice on a Curated Deck or a Word List", async () => {
    const { core, learner, words, learnLesson, xp } = await setup(1);
    await learnLesson(1);
    const [list] = await core.wordLists(learner.id);
    await core.saveWord(learner.id, words[0].id, list.id);

    await core.practiceWords(learner.id, "hop-hanh");
    await core.wordListPracticeWords(learner.id, list.id);

    expect(await xp()).toEqual({ today: 4, week: 4, total: 4 });
  });
});

describe("XP (lá) from Daily Review", () => {
  it("gives 1 lá for each Card rated, whatever the Rating", async () => {
    const { learnLesson, rateNext, waitUntilAllDue, xp } = await setup(4);
    await learnLesson(4);
    await waitUntilAllDue();

    for (const rating of RATINGS) expect(await rateNext(rating)).toBe(1);

    // 16 lá came from the lesson, days before.
    expect(await xp()).toEqual({ today: 4, week: 20, total: 20 });
  });

  it("takes the lá of an undone Rating back, from today, the week and the total", async () => {
    const { core, learner, learnLesson, rateNext, waitUntilAllDue, xp } = await setup(2);
    await learnLesson(2);
    await waitUntilAllDue();
    await rateNext();
    await rateNext();

    expect(await core.undoLastRating(learner.id)).toBe(true);

    // 8 lá came from the lesson.
    expect(await xp()).toEqual({ today: 1, week: 9, total: 9 });
  });

  it("keeps the lá of the Cards rated when the Learner stops mid-round", async () => {
    const { core, learner, learnLesson, rateNext, waitUntilAllDue, xp } = await setup(15);
    await learnLesson(15);
    await waitUntilAllDue();

    for (let i = 0; i < 12; i++) await rateNext();

    expect(await core.dailyReview(learner.id)).toMatchObject({ dueCount: 3 });
    // 60 lá came from the lesson.
    expect(await xp()).toEqual({ today: 12, week: 72, total: 72 });
  });

  it("keeps the lá once the Personal Word that earned it is deleted", async () => {
    const { core, clock, learner, rateNext, xp } = await setup();
    const [list] = await core.wordLists(learner.id);
    const wordId = await core.addPersonalWord(learner.id, list.id, {
      term: "kickoff",
      partOfSpeech: "n",
      meaning: "buổi khởi động",
    });
    await core.finishLesson(learner.id, [{ wordId, missed: false }]);
    const [{ after }] = await core.reviewHistory(learner.id, wordId);
    clock.set(after.dueAt);
    await rateNext();

    await core.deletePersonalWord(learner.id, wordId);

    // 4 lá came from the lesson.
    expect(await xp()).toEqual({ today: 1, week: 5, total: 5 });
  });

  describe("days and weeks in the Learner's timezone", () => {
    // 2026-12-06 is a Sunday: 23:30 in Hà Nội is 16:30 UTC, and 00:30 on
    // Monday in Hà Nội is 17:30 UTC, still Sunday in UTC.
    const sundayNight = new Date("2026-12-06T16:30:00Z");
    const mondayJustAfterMidnight = new Date("2026-12-06T17:30:00Z");

    it("starts today and the week over at 0:00 on Monday in Hà Nội, not in UTC", async () => {
      const { clock, learnLesson, rateNext, xp } = await setup(1);
      await learnLesson(1);
      clock.set(sundayNight);
      await rateNext();
      // 4 lá came from the lesson on Monday morning.
      expect(await xp()).toEqual({ today: 1, week: 5, total: 5 });

      clock.set(mondayJustAfterMidnight);

      expect(await xp()).toEqual({ today: 0, week: 0, total: 5 });
    });

    it("keeps the week going through the days before Monday", async () => {
      const { clock, learnLesson, rateNext, waitUntilAllDue, xp } = await setup(1);
      await learnLesson(1);
      await waitUntilAllDue();
      await rateNext();

      clock.set(sundayNight);

      expect(await xp()).toEqual({ today: 0, week: 5, total: 5 });
    });

    it("follows a Learner in another timezone", async () => {
      const { clock, learner, learnLesson, rateNext, setTimezone, xp } = await setup(1);
      await setTimezone(learner.id, "America/New_York"); // UTC-5
      await learnLesson(1);
      // Sunday 23:30 in New York is Monday 04:30 UTC.
      clock.set(new Date("2026-12-07T04:30:00Z"));
      await rateNext();

      // Monday 00:30 in New York.
      clock.set(new Date("2026-12-07T05:30:00Z"));

      // 4 lá came from the lesson, the week before.
      expect(await xp()).toEqual({ today: 0, week: 0, total: 5 });
    });
  });
});
