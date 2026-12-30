import { describe, expect, it } from "vitest";
import { type Direction, MAX_ATTEMPTS, RATINGS } from ".";
import { createFakeWordAudio, createTestCore, deckFile as deck } from "./testing";
import { xpLevelOf } from "./xp-level";

// Learners default to Asia/Ho_Chi_Minh (UTC+7). 2026-11-30 is a Monday.
const mondayMorning = new Date("2026-11-30T01:00:00Z"); // 08:00 in Hà Nội

/** `count` terms named `${prefix}1`, `${prefix}2`, … */
function terms(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);
}

/** A Learner, with a Curated Deck of `wordCount` Words to learn. */
async function setup(wordCount = 6) {
  const test = await createTestCore({ now: mondayMorning, wordAudio: createFakeWordAudio().wordAudio });
  await test.importDecks(deck("hop-hanh", terms("meeting", wordCount)));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const { words } = (await test.core.getCuratedDeck("hop-hanh"))!;

  /** Learns `count` Words of the Deck from `from` in a lesson, the first missed. */
  async function learnLesson(from: number, count: number) {
    await test.core.finishLesson(
      learner.id,
      words.slice(from, from + count).map((w, i) => ({ wordId: w.id, missed: i === 0 })),
    );
  }

  /** Rates every Card Daily Review shows next, in turn through the Ratings, until none is left today. */
  async function reviewAll() {
    for (let i = 0; ; i++) {
      const { next } = await test.core.dailyReview(learner.id);
      if (!next) return;
      await test.core.rate(learner.id, next.wordId, RATINGS[i % RATINGS.length]);
    }
  }

  /** Moves the clock on by `days` days. */
  function waitDays(days: number) {
    test.clock.set(new Date(test.clock.now().getTime() + days * 24 * 60 * 60 * 1000));
  }

  const operator = await test.signInOperator();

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
    await operator.publishDictationLesson(id);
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
    await operator.publishDictationLesson(id);
    return id;
  }

  /**
   * Saves lines of run `run` of a Dictation Lesson from its first, each
   * typed right as its text, or with its answer seen when it is null;
   * `positions` gives which lines when not all.
   */
  async function dictate(lessonId: string, run: number, typed: (string | null)[], positions = typed.map((_, i) => i)) {
    for (const [i, position] of positions.entries()) {
      const text = typed[i];
      await test.core.saveDictationLine(
        learner.id,
        { lessonId, run, position },
        text === null ? { outcome: "answer-seen" } : { outcome: "typed-right", typed: text },
      );
    }
  }

  /** Publishes a Passage of these Sentences, English with Vietnamese. */
  async function publishPassage(english: string[], vietnamese: string[]) {
    const topic = (await test.core.listTopics()).find((t) => t.name === "Văn phòng")!;
    const id = await operator.createPassage({
      level: "A2",
      length: "short",
      topicId: topic.id,
      english: english.join("\n"),
      vietnamese: vietnamese.join("\n"),
    });
    await operator.publishPassage(id);
    return id;
  }

  /**
   * Translates the Sentences of a Passage in `direction` from its first,
   * each as its text, or running out of tries when it is null.
   */
  async function translate(passageId: string, direction: Direction, texts: (string | null)[]) {
    for (const [position, text] of texts.entries()) {
      for (let i = 0; i < (text === null ? MAX_ATTEMPTS : 1); i++) {
        await test.core.submitTranslation(learner.id, { passageId, position, direction }, text ?? "Sai rồi.");
      }
    }
  }

  const xp = () => test.core.xp(learner.id);

  return {
    ...test,
    learner,
    words,
    learnLesson,
    reviewAll,
    waitDays,
    publishLesson,
    publishSong,
    dictate,
    publishPassage,
    translate,
    xp,
  };
}

describe("converting past learning to lá", () => {
  it("gives the lá that lessons and Daily Review earn, toward the total only", async () => {
    const { core, learner, words, learnLesson, reviewAll, waitDays, forgetXp, xp } = await setup(6);
    await learnLesson(0, 5);
    await core.markWordKnown(learner.id, words[5].id);
    waitDays(1);
    await reviewAll();
    waitDays(3);
    await reviewAll();
    const { total } = await xp();
    expect(total).toBeGreaterThan(20);
    await forgetXp();

    await core.convertPastXp();

    expect(await xp()).toEqual({ today: 0, week: 0, total });
  });

  it("gives the lá that completed Dictation Runs earn, halved for a redo", async () => {
    const { core, publishLesson, publishSong, dictate, waitDays, forgetXp, xp } = await setup(1);
    const lessonId = await publishLesson(["One.", "Two.", "Three."]);
    // A run left half done, then finished days later: the first completed run.
    await dictate(lessonId, 1, ["one"]);
    waitDays(2);
    await dictate(lessonId, 1, ["one", null, "three"]);
    await dictate(lessonId, 2, ["one", "two", null]);
    await dictate(lessonId, 3, [null], [0]);
    // The third line repeats the first, so it is not typed.
    const songId = await publishSong(["Hello, it's me", "I was wondering", "hello its me!"]);
    await dictate(songId, 1, ["hello its me", null]);
    const { total } = await xp();
    // 8 for the first run, 4 for the second, 5 for the song.
    expect(total).toBe(17);
    await forgetXp();

    await core.convertPastXp();

    expect(await xp()).toEqual({ today: 0, week: 0, total });
  });

  it("gives the lá that Passages translated to the end earn, halved for a redo in the same direction", async () => {
    const { core, learner, publishPassage, translate, forgetXp, xp } = await setup(1);
    const passageId = await publishPassage(["One.", "Two.", "Three."], ["Một.", "Hai.", "Ba."]);
    // A run left half done, then a redo finished: the first finished run.
    await translate(passageId, "en-vi", ["Một."]);
    await core.redoPassage(learner.id, passageId, "en-vi");
    await translate(passageId, "en-vi", ["Một.", null, "Ba."]);
    await core.redoPassage(learner.id, passageId, "en-vi");
    await translate(passageId, "en-vi", ["Một.", "Hai.", "Ba."]);
    await translate(passageId, "vi-en", ["One.", "Two.", null]);
    const { total } = await xp();
    // 9 for the first run, 4 for the redo, 9 the other way.
    expect(total).toBe(22);
    await forgetXp();

    await core.convertPastXp();

    expect(await xp()).toEqual({ today: 0, week: 0, total });
  });

  it("counts toward the XP Level", async () => {
    const { core, learnLesson, forgetXp, xp } = await setup(13);
    await learnLesson(0, 13);
    await forgetXp();
    expect(xpLevelOf((await xp()).total).xpLevel).toBe(1);

    await core.convertPastXp();

    // 13 Words at 4 lá each: 52 lá, 2 into Cấp 2.
    expect(xpLevelOf((await xp()).total)).toMatchObject({ xpLevel: 2, earned: 2 });
  });

  it("changes nothing when run again", async () => {
    const { core, learnLesson, forgetXp, xp } = await setup(3);
    await learnLesson(0, 3);
    await forgetXp();
    expect(await core.convertPastXp()).toEqual({ learners: 1, xp: 12 });

    expect(await core.convertPastXp()).toEqual({ learners: 0, xp: 0 });

    expect(await xp()).toEqual({ today: 0, week: 0, total: 12 });
  });

  it("leaves out the learning that earned lá already, done once lá existed", async () => {
    const { core, learnLesson, reviewAll, waitDays, forgetXp, xp } = await setup(5);
    await learnLesson(0, 3);
    await forgetXp();
    // Lá exist from here on: the Learner learns before the conversion runs.
    waitDays(1);
    await reviewAll();
    await learnLesson(3, 2);
    const earned = await xp();
    expect(earned.total).toBeGreaterThan(8);

    await core.convertPastXp();

    // 12 lá for the lesson from before lá existed.
    expect(await xp()).toEqual({ ...earned, total: earned.total + 12 });
  });

  it("gives nothing to a Learner who has learned nothing", async () => {
    const { core, signUp, learnLesson, forgetXp } = await setup(3);
    await learnLesson(0, 3);
    const newcomer = await core.ensureLearner(await signUp("minh@example.com"));
    await forgetXp();

    await core.convertPastXp();

    expect(await core.xp(newcomer.id)).toEqual({ today: 0, week: 0, total: 0 });
  });
});
