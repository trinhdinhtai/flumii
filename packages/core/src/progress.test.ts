import { describe, expect, it } from "vitest";
import type { Rating } from ".";
import { createTestCore, deckFile } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7): their day starts at 17:00 UTC.
const morning = new Date("2026-11-30T01:00:00Z"); // 08:00 on 30/11 in Hà Nội

function minutesLater(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

function daysLater(date: Date, days: number) {
  return minutesLater(date, days * 24 * 60);
}

/** Long enough before `morning` that Cards marked Biết rồi then are due by it. */
const longBefore = new Date("2026-09-01T01:00:00Z");

/**
 * A Learner with `due` Cards marked Biết rồi long ago, all due this
 * morning, and 10 more Words of the Deck "w" still to learn.
 */
async function setup({ due = 30 }: { due?: number } = {}) {
  const test = await createTestCore({ now: longBefore });
  const terms = Array.from({ length: due + 10 }, (_, i) => `w${i + 1}`);
  await test.importDecks(deckFile("w", terms));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const { words } = (await test.core.learnSession(learner.id, "w"))!;
  for (const word of words.slice(0, due)) {
    await test.core.markWordKnown(learner.id, word.id);
  }
  test.clock.set(morning);

  /** Rates whatever Daily Review shows next `times` times. */
  async function rate(times: number, rating: Rating = "good") {
    for (let i = 0; i < times; i++) {
      const { next } = await test.core.dailyReview(learner.id);
      if (!next) throw new Error("Daily Review is done");
      await test.core.rate(learner.id, next.wordId, rating);
    }
  }

  /**
   * Learns the next `count` Words of the Deck: in a lesson, remembered or
   * missed, or marked Biết rồi. Returns their ids.
   */
  async function learn(count: number, how: "remembered" | "missed" | "known" = "remembered") {
    const { words } = (await test.core.learnSession(learner.id, "w"))!;
    const ids = words.slice(0, count).map((w) => w.id);
    if (how === "known") {
      for (const id of ids) await test.core.markWordKnown(learner.id, id);
    } else {
      await test.core.finishLesson(
        learner.id,
        ids.map((wordId) => ({ wordId, missed: how === "missed" })),
      );
    }
    return ids;
  }

  return { ...test, learner, rate, learn };
}

describe("Studied Day and Streak", () => {
  it("makes today a Studied Day once the Learner rates 10 Cards", async () => {
    const { core, learner, rate } = await setup();

    // Quên keeps each Card due today, in relearning.
    await rate(9, "again");
    expect(await core.progress(learner.id)).toMatchObject({
      streak: 0,
      studiedToday: false,
    });

    await rate(1, "again");
    expect(await core.progress(learner.id)).toMatchObject({
      streak: 1,
      studiedToday: true,
    });
  });

  it("makes today a Studied Day once no Card is left due, after even one rating", async () => {
    const { core, learner, rate } = await setup({ due: 1 });

    await rate(1, "easy");

    expect(await core.progress(learner.id)).toMatchObject({
      streak: 1,
      studiedToday: true,
    });
  });

  it("makes today a Studied Day once the Learner finishes a lesson", async () => {
    const { core, learner, learn } = await setup({ due: 0 });

    await learn(1, "missed");

    expect(await core.progress(learner.id)).toMatchObject({
      streak: 1,
      studiedToday: true,
    });
  });

  it("does not count Words marked Biết rồi as reviews", async () => {
    const { core, learner, learn, rate } = await setup({ due: 2 });

    await learn(9, "known");
    await rate(1, "again");

    expect(await core.progress(learner.id)).toMatchObject({ studiedToday: false });
  });

  it("does not count a day without ratings, even with no Card due", async () => {
    const { core, clock, learner, rate } = await setup({ due: 1 });
    await rate(1, "easy");

    clock.set(daysLater(morning, 1));
    expect((await core.dailyReview(learner.id)).dueCount).toBe(0);
    expect(await core.progress(learner.id)).toMatchObject({ studiedToday: false });

    clock.set(daysLater(morning, 2));
    expect(await core.progress(learner.id)).toMatchObject({
      streak: 0,
      studiedToday: false,
    });
  });

  it("counts Studied Days in a row, keeping yesterday's Streak until today is studied", async () => {
    const { core, clock, learner, learn } = await setup({ due: 0 });
    for (const day of [0, 1, 2]) {
      clock.set(daysLater(morning, day));
      await learn(1);
    }
    expect(await core.progress(learner.id)).toMatchObject({ streak: 3, studiedToday: true });

    // Next morning: not studied yet, but the Streak is not lost.
    clock.set(daysLater(morning, 3));
    expect(await core.progress(learner.id)).toMatchObject({ streak: 3, studiedToday: false });

    await learn(1);
    expect(await core.progress(learner.id)).toMatchObject({ streak: 4, studiedToday: true });
  });

  it("starts the Streak over after a day missed", async () => {
    const { core, clock, learner, learn } = await setup({ due: 0 });
    await learn(1);

    clock.set(daysLater(morning, 2));
    expect(await core.progress(learner.id)).toMatchObject({ streak: 0 });

    await learn(1);
    expect(await core.progress(learner.id)).toMatchObject({ streak: 1 });
  });

  it("keeps a Studied Day once earned, even when later Ratings leave Cards due", async () => {
    const { core, learner, rate, learn } = await setup({ due: 1 });
    await rate(1, "easy");

    await learn(1, "missed");
    await rate(1, "again");
    expect(await core.progress(learner.id)).toMatchObject({ streak: 1, studiedToday: true });

    // Undoing a Rating that did not make the Studied Day keeps it too.
    await core.undoLastRating(learner.id);
    expect(await core.progress(learner.id)).toMatchObject({ streak: 1, studiedToday: true });
  });

  it("takes the Studied Day back when the Rating that made it is undone", async () => {
    const { core, learner, rate } = await setup();
    await rate(10, "again");

    await core.undoLastRating(learner.id);

    expect(await core.progress(learner.id)).toMatchObject({
      streak: 0,
      studiedToday: false,
    });
  });

  describe("days in the Learner's timezone", () => {
    it("counts 23:30 in Hà Nội for that day and 00:30 for the next", async () => {
      const { core, clock, learner, learn } = await setup({ due: 0 });

      clock.set(new Date("2026-11-30T16:30:00Z")); // 23:30 on 30/11 in Hà Nội
      await learn(1);
      clock.set(new Date("2026-11-30T17:30:00Z")); // 00:30 on 1/12 in Hà Nội
      expect(await core.progress(learner.id)).toMatchObject({
        streak: 1,
        studiedToday: false,
      });

      await learn(1);
      expect(await core.progress(learner.id)).toMatchObject({
        streak: 2,
        studiedToday: true,
      });
    });

    it("follows a Learner in another timezone", async () => {
      const { core, clock, learner, learn, setTimezone } = await setup({ due: 0 });
      await setTimezone(learner.id, "America/New_York"); // UTC-5

      clock.set(new Date("2026-12-01T03:00:00Z")); // 22:00 on 30/11 in New York
      await learn(1);
      clock.set(new Date("2026-12-01T06:00:00Z")); // 01:00 on 1/12 in New York
      await learn(1);

      expect(await core.progress(learner.id)).toMatchObject({
        streak: 2,
        studiedToday: true,
      });
    });
  });
});

describe("Progress", () => {
  it("counts the Cards due today and the Words the Learner has learned", async () => {
    const { core, learner, learn } = await setup({ due: 0 });
    expect(await core.progress(learner.id)).toMatchObject({
      dueToday: 0,
      learnedWordCount: 0,
    });

    await learn(2, "missed");
    await learn(1, "known");

    expect(await core.progress(learner.id)).toMatchObject({
      dueToday: 2,
      learnedWordCount: 3,
    });
  });

  it("counts the Ratings of Ôn tập, not those of lessons or Biết rồi", async () => {
    const { core, learner, learn, rate } = await setup({ due: 5 });
    await learn(2, "missed");
    await learn(1, "known");

    await rate(3);

    expect(await core.progress(learner.id)).toMatchObject({ reviewCount: 3 });
  });

  it("gives accuracy from the first Rating in Ôn tập, none before", async () => {
    const { core, learner, learn, rate } = await setup();
    await learn(1, "missed");
    expect(await core.progress(learner.id)).toMatchObject({ accuracy: null });

    await rate(1, "again");
    expect(await core.progress(learner.id)).toMatchObject({ accuracy: 0 });
  });

  it("takes accuracy as the share of Ratings that were not Quên rồi", async () => {
    const { core, learner, rate } = await setup();

    await rate(2, "again");
    await rate(6, "good");
    await rate(1, "hard");
    await rate(1, "easy");

    expect(await core.progress(learner.id)).toMatchObject({ reviewCount: 10, accuracy: 0.8 });
  });

  it("takes accuracy over the last 30 days, still counting older Ratings", async () => {
    const { core, clock, learner, rate } = await setup();
    await rate(10, "again");

    clock.set(daysLater(morning, 31));
    await rate(10, "good");

    expect(await core.progress(learner.id)).toMatchObject({ reviewCount: 20, accuracy: 1 });
  });

  it("sorts the Cards into đang học, đang ôn tập and đã thành thạo", async () => {
    const { core, learner, learn } = await setup({ due: 0 });

    await learn(2, "missed");
    await learn(3, "remembered");

    expect((await core.progress(learner.id)).cardStates).toEqual({
      learning: 2,
      reviewing: 3,
      mastered: 0,
    });
  });

  it("counts a Card as đã thành thạo once it waits 60 days or more", async () => {
    const { core, learner, rate } = await setup({ due: 1 });
    expect((await core.progress(learner.id)).cardStates).toMatchObject({ mastered: 0 });

    // Marked Biết rồi, the Card waits about 54 days: not yet 60. Remembered
    // then, its next wait stretches far past 60 days.
    await rate(1, "good");

    expect((await core.progress(learner.id)).cardStates).toEqual({
      learning: 0,
      reviewing: 0,
      mastered: 1,
    });
  });

  it("forecasts the Cards due on each of the next 7 days", async () => {
    const { core, clock, learner, learn } = await setup({ due: 0 });
    // On a new Word, Đã nhớ waits a few days, all in the forecast, and Quá
    // dễ about 54.
    const remembered = await learn(2, "remembered");
    await learn(1, "known");
    // Quên rồi keeps a Card due today, not in the forecast.
    await learn(1, "missed");

    const hanoiDate = (date: Date) => minutesLater(date, 7 * 60).toISOString().slice(0, 10);
    const dueDays = await Promise.all(
      remembered.map(async (wordId) => {
        const [{ after }] = await core.reviewHistory(learner.id, wordId);
        return hanoiDate(after.dueAt);
      }),
    );
    const forecastFrom = (days: string[]) =>
      days.map((day) => ({ day, dueCount: dueDays.filter((d) => d === day).length }));

    const { forecast } = await core.progress(learner.id);
    expect(forecast).toEqual(
      forecastFrom([1, 2, 3, 4, 5, 6, 7].map((day) => `2026-12-0${day}`)),
    );
    expect(forecast.reduce((sum, { dueCount }) => sum + dueCount, 0)).toBe(2);

    clock.set(daysLater(morning, 3));
    expect((await core.progress(learner.id)).forecast.slice(0, 3)).toEqual(
      forecastFrom(["2026-12-04", "2026-12-05", "2026-12-06"]),
    );
  });
});
