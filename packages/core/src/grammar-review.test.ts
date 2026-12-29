import { describe, expect, it } from "vitest";
import {
  GrammarReviewStaleError,
  type GrammarExercise,
  type GrammarExerciseInput,
  type GrammarExerciseToDo,
  type GrammarExerciseToReview,
} from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

/** 15:00 on 18 December in Hồ Chí Minh City, the timezone a Learner starts with. */
const now = new Date("2026-12-18T08:00:00Z");
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** `count` gap exercises, "`name` 1 ___." and on, each answered "right". */
function gaps(name: string, count: number): GrammarExerciseInput[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: "gap",
    prompt: `${name} ${i + 1} ___.`,
    answers: ["right"],
    explanation: "Vì vậy.",
  }));
}

/** A signed-in Learner, and `publish` to give them a Grammar Lesson. */
async function withLearner() {
  const { wordAudio } = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio });
  const { core, clock } = test;
  const operator = await test.signInOperator();
  const learnerId = (await core.ensureLearner(await test.signUp("learner@example.com"))).id;

  /** Publishes a lesson with `exercises`, 8 of them easy ones so every run has them all. */
  const publish = async (title: string, exercises: GrammarExerciseInput[]) => {
    const { id, slug } = await operator.createGrammarLesson({ title, level: "A1" });
    const lesson = {
      title,
      level: "A1" as const,
      explanation: "Dùng để nói ai là gì.",
      examples: [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }],
    };
    await operator.saveGrammarLesson(id, { ...lesson, exercises });
    await operator.generateGrammarAudio(id);
    expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
    const edit = async (change: (exercises: GrammarExercise[]) => GrammarExerciseInput[]) =>
      operator.saveGrammarLesson(id, {
        ...lesson,
        exercises: change((await operator.getGrammarLesson(id))!.exercises),
      });
    return { id, slug, edit };
  };

  /** Does a Grammar Run of `slug`, wrong only on the exercises whose prompts start with one of `wrong`. */
  const run = async (slug: string, wrong: string[], learner = learnerId) => {
    const { runId, exercises } = (await core.startGrammarRun(learner, slug))!;
    for (const exercise of exercises) {
      const right = !wrong.some((start) => exercise.prompt.startsWith(start));
      await core.answerGrammarExercise(learner, runId, exercise.id, answerTo(exercise, right));
    }
  };

  /** The prompts Grammar Review asks now, in order. */
  const asked = async () => (await core.startGrammarReview(learnerId)).exercises.map(({ prompt }) => prompt);

  /** Answers `exercise` as Grammar Review showed it. */
  const answer = (exercise: GrammarExerciseToReview, right: boolean) =>
    core.answerGrammarReview(learnerId, exercise.id, exercise.showingId, answerTo(exercise, right));

  /** Answers the first exercise Grammar Review asks now. */
  const review = async (right: boolean) => {
    const [exercise] = (await core.startGrammarReview(learnerId)).exercises;
    return answer(exercise, right);
  };

  const wait = (ms: number) => clock.set(new Date(clock.now().getTime() + ms));
  return { ...test, operator, learnerId, publish, run, asked, answer, review, wait };
}

/** An answer to a gap exercise of gaps(), or to CHOICE. */
function answerTo(exercise: GrammarExerciseToDo, right: boolean) {
  if (exercise.kind === "choice") return { kind: "choice" as const, option: exercise.options.indexOf(right ? "is" : "am") };
  return { kind: "gap" as const, text: right ? "right" : "wrong" };
}

const CHOICE: GrammarExerciseInput = {
  kind: "choice",
  prompt: "She ___ a teacher.",
  options: ["is", "am", "are", "be"],
  answer: 0,
  explanation: "Chủ ngữ số ít dùng is.",
};

describe("A Grammar Exercise answered wrong in a Grammar Run", () => {
  it("is due from the next day, and the ones answered right never are", async () => {
    const { core, learnerId, publish, run, asked, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));

    await run(slug, ["Câu 3"]);

    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    expect(await asked()).toEqual([]);
    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
    expect(await asked()).toEqual(["Câu 3 ___."]);
  });

  it("is due once midnight has passed in the Learner's timezone", async () => {
    const { core, clock, learnerId, publish, run } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    // 23:30 on the 18th in Hồ Chí Minh City.
    clock.set(new Date("2026-12-18T16:30:00Z"));
    await run(slug, ["Câu 1"]);

    clock.set(new Date("2026-12-18T16:59:59Z"));
    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    clock.set(new Date("2026-12-18T17:00:00Z"));
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });

  it("follows a Learner in another timezone", async () => {
    const { core, clock, learnerId, setTimezone, publish, run } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await setTimezone(learnerId, "America/New_York");
    // 11:30 on the 18th in New York.
    clock.set(new Date("2026-12-18T16:30:00Z"));
    await run(slug, ["Câu 1"]);

    clock.set(new Date("2026-12-19T04:59:59Z"));
    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    clock.set(new Date("2026-12-19T05:00:00Z"));
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });

  it("is due the next day even when the run is left unfinished", async () => {
    const { core, learnerId, publish, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    const { runId, exercises } = (await core.startGrammarRun(learnerId, slug))!;
    await core.answerGrammarExercise(learnerId, runId, exercises[0].id, { kind: "gap", text: "wrong" });

    wait(DAY);

    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });

  it("is due to the Learner who missed it alone", async () => {
    const { core, signUp, publish, run, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;

    wait(DAY);

    expect(await core.grammarReviewDue(other)).toBe(0);
    expect((await core.startGrammarReview(other)).exercises).toEqual([]);
  });
});

describe("Answering in Grammar Review", () => {
  it("brings an exercise answered right back after 3, 7 then 16 days, and no more after the fourth time", async () => {
    const { core, learnerId, publish, run, review, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    wait(DAY);

    for (const days of [3, 7, 16]) {
      expect(await review(true)).toMatchObject({ right: true });
      wait((days - 1) * DAY);
      expect(await core.grammarReviewDue(learnerId)).toBe(0);
      wait(DAY);
      expect(await core.grammarReviewDue(learnerId)).toBe(1);
    }
    await review(true);
    wait(1000 * DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(0);
  });

  it("counts the days from the day it is answered, however overdue it was", async () => {
    const { core, learnerId, publish, run, review, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    wait(10 * DAY);

    await review(true);

    wait(2 * DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });

  it("starts over from the next day once answered wrong", async () => {
    const { core, learnerId, publish, run, review, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    wait(DAY);
    await review(true);
    wait(3 * DAY);

    expect(await review(false)).toMatchObject({ right: false, answers: ["right"], explanation: "Vì vậy." });

    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    wait(DAY);
    await review(true);
    wait(2 * DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });

  it("asks 8 exercises at most, the longest overdue first, and the rest after them", async () => {
    const { answer, core, learnerId, publish, run, asked, wait } = await withLearner();
    const first = await publish("Bài một", gaps("Trước", 8));
    const second = await publish("Bài hai", gaps("Sau", 8));
    await run(second.slug, ["Sau 1", "Sau 2"]);
    wait(DAY);
    await run(first.slug, ["Trước"]);
    wait(DAY);

    expect(await core.grammarReviewDue(learnerId)).toBe(10);
    const review = await core.startGrammarReview(learnerId);
    expect(review.due).toBe(10);
    const prompts = review.exercises.map(({ prompt }) => prompt);
    expect(prompts).toHaveLength(8);
    expect(prompts.slice(0, 2).toSorted()).toEqual(["Sau 1 ___.", "Sau 2 ___."]);

    for (const exercise of review.exercises) {
      await answer(exercise, true);
    }
    expect(await asked()).toHaveLength(2);
  });

  it("keeps each answer at once, so the exercises left are still due when the Learner stops", async () => {
    const { core, learnerId, publish, run, review, asked, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1", "Câu 2", "Câu 3"]);
    wait(DAY);
    const before = await asked();

    await review(true);

    expect(await core.grammarReviewDue(learnerId)).toBe(2);
    expect(await asked()).toEqual(before.slice(1));
  });

  it("shows an exercise without its answer, and its options in the same order when opened again", async () => {
    const { answer, core, learnerId, publish, run, wait } = await withLearner();
    const { slug } = await publish("Bài một", [CHOICE, ...gaps("Câu", 7)]);
    await run(slug, ["She"]);
    wait(DAY);

    const { exercises } = await core.startGrammarReview(learnerId);

    expect(exercises).toEqual([
      {
        id: expect.any(String),
        showingId: expect.any(String),
        kind: "choice",
        prompt: CHOICE.prompt,
        options: expect.any(Array),
        answered: null,
      },
    ]);
    for (let i = 0; i < 5; i++) expect((await core.startGrammarReview(learnerId)).exercises).toEqual(exercises);
    expect(await answer(exercises[0], true)).toMatchObject({ right: true });
  });

  it("refuses an exercise already answered", async () => {
    const { answer, core, learnerId, publish, run, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    wait(DAY);
    const [exercise] = (await core.startGrammarReview(learnerId)).exercises;
    await answer(exercise, true);

    await expect(answer(exercise, true)).rejects.toThrow(GrammarReviewStaleError);
    expect((await core.xp(learnerId)).today).toBe(1);
  });

  it("refuses an answer to a showing left open once the exercise is answered and shown again", async () => {
    const { answer, core, learnerId, publish, run, wait } = await withLearner();
    const { slug } = await publish("Bài một", [CHOICE, ...gaps("Câu", 7)]);
    await run(slug, ["She"]);
    wait(DAY);
    const [leftOpen] = (await core.startGrammarReview(learnerId)).exercises;
    await answer(leftOpen, false);
    wait(DAY);
    const [shownAgain] = (await core.startGrammarReview(learnerId)).exercises;

    await expect(answer(leftOpen, true)).rejects.toThrow(GrammarReviewStaleError);

    expect(shownAgain.id).toBe(leftOpen.id);
    expect(await answer(shownAgain, true)).toMatchObject({ right: true });
  });

  it("earns 1 lá for each answer, right or wrong, and changes neither the Streak nor the Studied Days nor any Card", async () => {
    const { core, learnerId, publish, run, review, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1", "Câu 2"]);
    wait(DAY);
    const before = await core.progress(learnerId);

    expect(await review(true)).toMatchObject({ xp: 1 });
    expect(await review(false)).toMatchObject({ xp: 1 });

    expect((await core.xp(learnerId)).today).toBe(2);
    expect(await core.progress(learnerId)).toEqual(before);
  });
});

describe("Answering again in a Grammar Run an exercise in Grammar Review", () => {
  it("starts it over when wrong, even once learned", async () => {
    const { core, learnerId, publish, run, review, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    for (const days of [1, 3, 7, 16]) {
      wait(days * DAY);
      await review(true);
    }

    await run(slug, ["Câu 1"]);

    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
    await review(true);
    wait(3 * DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });

  it("leaves when it is due as it was when right", async () => {
    const { core, learnerId, publish, run, review, wait } = await withLearner();
    const { slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    await run(slug, []);
    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);

    await review(true);
    wait(2 * DAY);
    await run(slug, []);

    wait(DAY);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
  });
});

describe("Grammar Review of a lesson an Operator changes", () => {
  it("asks no exercise of a hidden lesson, until it is shown again", async () => {
    const { answer, core, operator, learnerId, publish, run, asked, wait } = await withLearner();
    const { id, slug } = await publish("Bài một", gaps("Câu", 8));
    await run(slug, ["Câu 1"]);
    wait(DAY);
    const [exercise] = (await core.startGrammarReview(learnerId)).exercises;

    await operator.hideGrammarLesson(id);

    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    expect(await asked()).toEqual([]);
    expect(await answer(exercise, true)).toBeNull();

    await operator.publishGrammarLesson(id);
    expect(await core.grammarReviewDue(learnerId)).toBe(1);
    expect(await asked()).toEqual(["Câu 1 ___."]);
  });

  it("forgets an exercise removed, and keeps the others", async () => {
    const { answer, core, learnerId, publish, run, asked, wait } = await withLearner();
    const { slug, edit } = await publish("Bài một", gaps("Câu", 9));
    // Of 9 exercises a run draws 8, so two runs meet them all.
    await run(slug, ["Câu"]);
    await run(slug, ["Câu"]);
    wait(DAY);
    const { exercises } = await core.startGrammarReview(learnerId);
    const removed = exercises[0];

    await edit((all) => all.filter(({ id }) => id !== removed.id));

    expect(await core.grammarReviewDue(learnerId)).toBe(8);
    expect(await asked()).not.toContain(removed.prompt);
    await expect(answer(removed, true)).rejects.toThrow(GrammarReviewStaleError);
  });

  it("takes no answer to an exercise whose right answer changed since it was shown, and asks it anew", async () => {
    const { answer, core, learnerId, publish, run, wait } = await withLearner();
    const { slug, edit } = await publish("Bài một", [CHOICE, ...gaps("Câu", 7)]);
    await run(slug, ["She"]);
    wait(DAY);
    const [shown] = (await core.startGrammarReview(learnerId)).exercises;

    await edit((all) =>
      all.map((exercise) => (exercise.kind === "choice" ? { ...exercise, options: ["was", "is", "am", "are"], answer: 1 } : exercise)),
    );

    await expect(answer(shown, true)).rejects.toThrow(GrammarReviewStaleError);
    const [anew] = (await core.startGrammarReview(learnerId)).exercises;
    expect(anew.id).toBe(shown.id);
    expect(await answer(anew, true)).toMatchObject({ right: true });
  });
});
