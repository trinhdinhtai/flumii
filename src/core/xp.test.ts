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

describe("XP (lá) from Daily Review", () => {
  it("gives 1 lá for each Card rated, whatever the Rating", async () => {
    const { learnLesson, rateNext, waitUntilAllDue, xp } = await setup(4);
    await learnLesson(4);
    await waitUntilAllDue();

    for (const rating of RATINGS) expect(await rateNext(rating)).toBe(1);

    expect(await xp()).toEqual({ today: 4, week: 4, total: 4 });
  });

  it("takes the lá of an undone Rating back, from today, the week and the total", async () => {
    const { core, learner, learnLesson, rateNext, waitUntilAllDue, xp } = await setup(2);
    await learnLesson(2);
    await waitUntilAllDue();
    await rateNext();
    await rateNext();

    expect(await core.undoLastRating(learner.id)).toBe(true);

    expect(await xp()).toEqual({ today: 1, week: 1, total: 1 });
  });

  it("keeps the lá of the Cards rated when the Learner stops mid-round", async () => {
    const { core, learner, learnLesson, rateNext, waitUntilAllDue, xp } = await setup(15);
    await learnLesson(15);
    await waitUntilAllDue();

    for (let i = 0; i < 12; i++) await rateNext();

    expect(await core.dailyReview(learner.id)).toMatchObject({ dueCount: 3 });
    expect(await xp()).toEqual({ today: 12, week: 12, total: 12 });
  });

  it("gives no Daily Review lá for the first Rating a lesson or Biết rồi gives a Card", async () => {
    const { core, learner, words, learnLesson, xp } = await setup(2);

    await learnLesson(1);
    await core.markWordKnown(learner.id, words[1].id);

    expect(await xp()).toEqual({ today: 0, week: 0, total: 0 });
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

    expect(await xp()).toEqual({ today: 1, week: 1, total: 1 });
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
      expect(await xp()).toEqual({ today: 1, week: 1, total: 1 });

      clock.set(mondayJustAfterMidnight);

      expect(await xp()).toEqual({ today: 0, week: 0, total: 1 });
    });

    it("keeps the week going through the days before Monday", async () => {
      const { clock, learnLesson, rateNext, waitUntilAllDue, xp } = await setup(1);
      await learnLesson(1);
      await waitUntilAllDue();
      await rateNext();

      clock.set(sundayNight);

      expect(await xp()).toMatchObject({ today: 0, week: 1, total: 1 });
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

      expect(await xp()).toEqual({ today: 0, week: 0, total: 1 });
    });
  });
});
