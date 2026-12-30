import { describe, expect, it } from "vitest";
import { type Direction, MAX_ATTEMPTS, RATINGS, type Rating, SentenceDoneError } from ".";
import { createFakeWordAudio, createTestCore, deckFile as deck } from "./testing";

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
      const { core, clock, learner, words, rateNext, xp } = await setup(1);
      // Missed in its lesson, the Word is due again the same Monday.
      await core.finishLesson(learner.id, [{ wordId: words[0].id, missed: true }]);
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

/** A Learner, and an Operator who publishes Dictation Lessons and Song Lessons for them. */
async function dictationSetup() {
  const test = await createTestCore({ now: mondayMorning, wordAudio: createFakeWordAudio().wordAudio });
  const operator = await test.signInOperator();
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));

  /** Publishes a Dictation Lesson with a line for each English text. */
  async function publishLesson(english: string[]) {
    const { id: collectionId } = (await operator.getDictationCollection("hoi-thoai"))!;
    const id = await operator.createDictationLesson({ collectionId, title: "At the café", level: "A2" });
    for (const text of english) {
      await operator.addDictationLine(id, {
        speaker: "Anna",
        voice: "female",
        english: text,
        vietnamese: "Một câu.",
        acceptedSpellings: [],
      });
    }
    await operator.generateDictationAudio(id);
    expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
    return id;
  }

  /** Publishes a Song Lesson, a line for each line of `lyrics`. */
  async function publishSong(lyrics: string[]) {
    const id = await operator.createSongLesson({
      youtubeLink: "https://www.youtube.com/watch?v=YQHsXMglC9A",
      title: "Hello",
      artist: "Adele",
      level: "B1",
      lyrics: lyrics.join("\n"),
    });
    for (const [position, english] of lyrics.entries()) {
      await operator.editSongLine(id, position, { english, vietnamese: "Một dòng.", acceptedSpellings: [] });
    }
    await operator.setSongLineStarts(id, lyrics.map((_, i) => i * 1000));
    expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
    return id;
  }

  /**
   * Saves the line at `position` of run `run`, typed right as `typed`, or
   * with its answer seen when `typed` is null; returns the XP it earned.
   */
  async function save(lessonId: string, run: number, position: number, typed: string | null) {
    const saved = await test.core.saveDictationLine(
      learner.id,
      { lessonId, run, position },
      typed === null ? { outcome: "answer-seen" } : { outcome: "typed-right", typed },
    );
    return saved!.xp;
  }

  /** Does run `run` of the lesson, line by line, typed right where `typed` has text; returns the XP of the last save. */
  async function doRun(lessonId: string, run: number, typed: (string | null)[]) {
    let earned = 0;
    for (const [position, text] of typed.entries()) earned = await save(lessonId, run, position, text);
    return earned;
  }

  const xp = () => test.core.xp(learner.id);

  return { ...test, learner, publishLesson, publishSong, save, doRun, xp };
}

const TEN = ["One.", "Two.", "Three.", "Four.", "Five.", "Six.", "Seven.", "Eight.", "Nine.", "Ten."];
const SIX_RIGHT_FOUR_SEEN = ["one", "two", "three", "four", "five", "six", null, null, null, null];

describe("XP (lá) from Dictation", () => {
  it("gives 2 lá for each line of a completed run, and 1 more for each typed right", async () => {
    const { publishLesson, doRun, xp } = await dictationSetup();
    const lessonId = await publishLesson(TEN);

    expect(await doRun(lessonId, 1, SIX_RIGHT_FOUR_SEEN)).toBe(26);

    expect(await xp()).toEqual({ today: 26, week: 26, total: 26 });
  });

  it("gives nothing for the repeated lines of a Song Lesson, which are not typed", async () => {
    const { publishSong, save, xp } = await dictationSetup();
    // The third line repeats the first, so only two are typed.
    const lessonId = await publishSong(["Hello, it's me", "I was wondering", "hello its me!"]);

    expect(await save(lessonId, 1, 0, "hello its me")).toBe(0);
    expect(await save(lessonId, 1, 1, null)).toBe(5);

    expect(await xp()).toEqual({ today: 5, week: 5, total: 5 });
  });

  it("gives half, rounded down, for completing the lesson again, the lá for lines typed right too", async () => {
    const { publishLesson, doRun, xp } = await dictationSetup();
    const lessonId = await publishLesson(["One.", "Two.", "Three."]);
    await doRun(lessonId, 1, [null, null, null]);

    expect(await doRun(lessonId, 2, ["one", "two", null])).toBe(4);
    expect(await doRun(lessonId, 3, ["one", "two", "three"])).toBe(4);

    expect(await xp()).toEqual({ today: 14, week: 14, total: 14 });
  });

  it("counts the first completed run as the first, after a run left half done", async () => {
    const { publishLesson, save, doRun, xp, clock } = await dictationSetup();
    const lessonId = await publishLesson(TEN);
    await save(lessonId, 1, 0, "one");
    await save(lessonId, 1, 1, null);

    // Days later, the Learner goes on with the run they left.
    clock.set(new Date("2026-12-02T01:00:00Z"));
    expect(await doRun(lessonId, 1, SIX_RIGHT_FOUR_SEEN)).toBe(25);

    expect(await xp()).toEqual({ today: 25, week: 25, total: 25 });
  });

  it("gives nothing for redoing only the lines whose answer was seen, as that saves no run", async () => {
    const { core, learner, publishLesson, doRun, xp } = await dictationSetup();
    const lessonId = await publishLesson(TEN);
    await doRun(lessonId, 1, SIX_RIGHT_FOUR_SEEN);

    // Redoing the seen lines happens in the browser only: the run stays as it was.
    expect((await core.openDictationLesson(learner.id, lessonId))!.progress).toMatchObject({ run: 1, completions: 1 });

    expect(await xp()).toEqual({ today: 26, week: 26, total: 26 });
  });

  it("gives the lá once, as the run is completed, however often its lines are saved again", async () => {
    const { publishLesson, save, doRun, xp } = await dictationSetup();
    const lessonId = await publishLesson(["One.", "Two."]);
    expect(await save(lessonId, 1, 0, "one")).toBe(0);
    expect(await save(lessonId, 1, 1, "two")).toBe(6);

    expect(await doRun(lessonId, 1, ["one", "two"])).toBe(0);
    expect(await save(lessonId, 1, 1, null)).toBe(0);

    expect(await xp()).toEqual({ today: 6, week: 6, total: 6 });
  });
});

const ENGLISH = ["One.", "Two.", "Three.", "Four.", "Five.", "Six."];
const VIETNAMESE = ["Một.", "Hai.", "Ba.", "Bốn.", "Năm.", "Sáu."];

/** A Learner, and a published Passage of `sentenceCount` Sentences, at most six, for them to translate. */
async function translationSetup(sentenceCount = 6) {
  const test = await createTestCore({ now: mondayMorning });
  const operator = await test.signInOperator();
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const topic = (await test.core.listTopics()).find((t) => t.name === "Văn phòng")!;
  const passageId = await operator.createPassage({
    level: "A2",
    length: "short",
    topicId: topic.id,
    english: ENGLISH.slice(0, sentenceCount).join("\n"),
    vietnamese: VIETNAMESE.slice(0, sentenceCount).join("\n"),
  });
  await operator.publishPassage(passageId);
  const answers = { "en-vi": VIETNAMESE.slice(0, sentenceCount), "vi-en": ENGLISH.slice(0, sentenceCount) };

  /** Submits `text` for the Sentence at `position`; returns the XP it earned. */
  async function submit(position: number, text: string, direction: Direction = "en-vi") {
    const result = await test.core.submitTranslation(learner.id, { passageId, position, direction }, text);
    return result.xp;
  }

  /**
   * Translates every Sentence in `direction`, right but for the positions in
   * `outOfTries`, which run out of tries; returns the XP of the last submission.
   */
  async function translateAll(direction: Direction = "en-vi", outOfTries: number[] = []) {
    let earned = 0;
    for (const [position, answer] of answers[direction].entries()) {
      if (outOfTries.includes(position)) {
        for (let i = 0; i < MAX_ATTEMPTS; i++) earned = await submit(position, "Sai rồi.", direction);
      } else {
        earned = await submit(position, answer, direction);
      }
    }
    return earned;
  }

  const redo = (direction: Direction = "en-vi") => test.core.redoPassage(learner.id, passageId, direction);
  const xp = () => test.core.xp(learner.id);

  return { ...test, learner, passageId, submit, translateAll, redo, xp };
}

describe("XP (lá) from translating", () => {
  it("gives 3 lá for each Sentence as the last one is done, those out of tries too", async () => {
    const { translateAll, xp } = await translationSetup();

    expect(await translateAll("en-vi", [1, 4])).toBe(18);

    expect(await xp()).toEqual({ today: 18, week: 18, total: 18 });
  });

  it("gives half, rounded down, for translating the Passage again in the same direction", async () => {
    const { translateAll, redo, xp } = await translationSetup(3);
    expect(await translateAll()).toBe(9);

    await redo();
    expect(await translateAll()).toBe(4);
    await redo();
    expect(await translateAll("en-vi", [0, 1, 2])).toBe(4);

    expect(await xp()).toEqual({ today: 17, week: 17, total: 17 });
  });

  it("gives the full lá for translating the Passage the other way for the first time", async () => {
    const { translateAll, xp } = await translationSetup();
    await translateAll("en-vi");

    expect(await translateAll("vi-en")).toBe(18);

    expect(await xp()).toEqual({ today: 36, week: 36, total: 36 });
  });

  it("counts the first finished run as the first, after a run left half done", async () => {
    const { submit, translateAll, redo, xp } = await translationSetup();
    await submit(0, "Một.");
    await submit(1, "Hai.");

    await redo();
    expect(await translateAll()).toBe(18);

    expect(await xp()).toEqual({ today: 18, week: 18, total: 18 });
  });

  it("gives the lá once in a run, as its last Sentence is done, in whatever order they are done", async () => {
    const { core, learner, passageId, submit, xp } = await translationSetup(3);

    expect(await submit(2, "Ba.")).toBe(0);
    expect(await submit(0, "Một.")).toBe(0);
    expect(await submit(1, "Sai rồi.")).toBe(0);
    expect(await submit(1, "Hai.")).toBe(9);
    await expect(
      core.submitTranslation(learner.id, { passageId, position: 1, direction: "en-vi" }, "Hai."),
    ).rejects.toThrow(SentenceDoneError);

    expect(await xp()).toEqual({ today: 9, week: 9, total: 9 });
  });
});
