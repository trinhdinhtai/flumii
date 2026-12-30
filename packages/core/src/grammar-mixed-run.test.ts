import { describe, expect, it } from "vitest";
import {
  GrammarExerciseAnsweredError,
  GrammarRunCancelledError,
  type GrammarExercise,
  type GrammarExerciseInput,
  type GrammarExerciseToDo,
  type MixedGrammarRunToDo,
} from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-18T08:00:00Z");
const DAY = 24 * 3_600_000;

/** The group most tests use: to-be and present-simple. */
const BE_OR_DO = "be-hay-do";

/** `count` gap exercises about `point`, "`point` `difficulty`.1 ___." and on, each answered "right". */
function gaps(point: string, difficulty: 1 | 2 | 3, count: number): GrammarExerciseInput[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: "gap",
    prompt: `${point} ${difficulty}.${i + 1} ___.`,
    answers: ["right"],
    explanation: "Vì vậy.",
    difficulty,
    point,
  }));
}

/** Easy exercises about `point`, enough to publish a lesson, and never in a Mixed Grammar Run. */
const easy = (point: string) => gaps(point, 1, 8);

/** How many of `exercises` are about each Grammar Point, by the names gaps() gives them. */
function countByPoint(exercises: { prompt: string }[]) {
  const counts: Record<string, number> = {};
  for (const { prompt } of exercises) {
    const point = prompt.split(" ")[0];
    counts[point] = (counts[point] ?? 0) + 1;
  }
  return counts;
}

const promptsOf = (run: { exercises: { prompt: string }[] }) => run.exercises.map(({ prompt }) => prompt);

/** An answer to an exercise of gaps(), or to CHOICE. */
function answerTo(exercise: GrammarExerciseToDo, right: boolean) {
  if (exercise.kind === "choice") return { kind: "choice" as const, option: exercise.options.indexOf(right ? "is" : "am") };
  return { kind: "gap" as const, text: right ? "right" : "wrong" };
}

/** A signed-in Learner, and `publish` to give them Grammar Lessons. */
async function withLearner() {
  const { wordAudio } = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio });
  const { core, clock } = test;
  const operator = await test.signInOperator();
  const learnerId = (await core.ensureLearner(await test.signUp("learner@example.com"))).id;

  /** Writes a draft Grammar Lesson that teaches `points`, with `exercises`. */
  const draft = async (title: string, points: string[], exercises: GrammarExerciseInput[]) => {
    const { id, slug } = await operator.createGrammarLesson({ title, level: "A1" });
    const lesson = {
      title,
      level: "A1" as const,
      points,
      explanation: "Dùng để nói ai là gì.",
      examples: [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }],
    };
    await operator.saveGrammarLesson(id, { ...lesson, exercises });
    const edit = async (change: (exercises: GrammarExercise[]) => GrammarExerciseInput[]) =>
      operator.saveGrammarLesson(id, {
        ...lesson,
        exercises: change((await operator.getGrammarLesson(id))!.exercises),
      });
    return { id, slug, edit };
  };
  const publish = async (title: string, points: string[], exercises: GrammarExerciseInput[]) => {
    const lesson = await draft(title, points, exercises);
    await operator.generateGrammarAudio(lesson.id);
    expect(await operator.publishGrammarLesson(lesson.id)).toEqual({ published: true });
    return lesson;
  };
  /** Publishes a lesson about `point` with `count` exercises of each difficulty, or the easy ones to publish it with. */
  const publishPoint = (point: string, count = 8) =>
    publish(point, [point], [...easy(point), ...gaps(point, 2, count), ...gaps(point, 3, count)]);

  const start = async (code = BE_OR_DO, learner = learnerId) => (await core.startMixedGrammarRun(learner, code))!;
  /** Publishes a lesson about each of to-be, which it gives, and present-simple. */
  const publishBoth = async () => {
    const lesson = await publishPoint("to-be");
    await publishPoint("present-simple");
    return lesson;
  };
  /** Does a Grammar Run of the lesson `slug`, every answer right or every one wrong. */
  const doLesson = async (slug: string, right: boolean) => {
    const { runId, exercises } = (await core.startGrammarRun(learnerId, slug))!;
    for (const exercise of exercises) await core.answerGrammarExercise(learnerId, runId, exercise.id, answerTo(exercise, right));
  };
  /** Answers every exercise of `run`, the first `rights` right, and gives how it went. */
  const finish = async (run: MixedGrammarRunToDo, rights = 8) => {
    let completed = null;
    for (const [i, exercise] of run.exercises.entries()) {
      ({ completed } = await core.answerMixedGrammarExercise(learnerId, run.runId, exercise.id, answerTo(exercise, i < rights)));
    }
    return completed;
  };
  const wait = (ms: number) => clock.set(new Date(clock.now().getTime() + ms));
  return { ...test, operator, learnerId, draft, publish, publishPoint, publishBoth, start, doLesson, finish, wait };
}

describe("Beginning a Mixed Grammar Run", () => {
  it("asks 8 exercises of difficulty 2 and 3, as many about each of two Grammar Points, the harder ones last", async () => {
    const { publishPoint, start } = await withLearner();
    await publishPoint("to-be");
    await publishPoint("present-simple");

    const run = await start();

    expect(run.name).toBe("Be hay do?");
    expect(new Set(promptsOf(run)).size).toBe(8);
    expect(countByPoint(run.exercises)).toEqual({ "to-be": 4, "present-simple": 4 });
    const difficulties = promptsOf(run).map((prompt) => Number(prompt.split(" ")[1][0]));
    expect(difficulties).not.toContain(1);
    expect(difficulties).toEqual(difficulties.toSorted());
  });

  it("shares the exercises among three Grammar Points as evenly as can be", async () => {
    const { publishPoint, start } = await withLearner();
    for (const point of ["first-conditional", "second-conditional", "third-conditional"]) await publishPoint(point);

    const run = await start("cau-dieu-kien-1-2-hay-3");

    expect(Object.values(countByPoint(run.exercises)).sort()).toEqual([2, 3, 3]);
  });

  it("fills in from the other Grammar Points when one runs short", async () => {
    const { publishPoint, publish, start } = await withLearner();
    await publishPoint("to-be");
    await publish("present-simple", ["present-simple"], [...easy("present-simple"), ...gaps("present-simple", 3, 1)]);

    expect(countByPoint((await start()).exercises)).toEqual({ "to-be": 7, "present-simple": 1 });
  });

  it("takes from every published lesson that teaches a point, and from no draft or hidden one", async () => {
    const { operator, publish, draft, start } = await withLearner();
    await publish("Một", ["to-be"], [...easy("to-be"), ...gaps("to-be", 2, 1)]);
    await publish("Hai", ["articles", "present-simple"], [...easy("articles"), ...gaps("articles", 2, 5), ...gaps("present-simple", 2, 1)]);
    await draft("Ba", ["to-be"], [...easy("to-be"), ...gaps("to-be", 3, 5)]);
    const hidden = await publish("Bốn", ["present-simple"], [...easy("present-simple"), ...gaps("present-simple", 3, 5)]);
    await operator.hideGrammarLesson(hidden.id);

    expect(promptsOf(await start()).sort()).toEqual(["present-simple 2.1 ___.", "to-be 2.1 ___."]);
  });

  it("does not begin while a Grammar Point has no exercise hard enough, nor for a group there is not", async () => {
    const { core, learnerId, publish, publishPoint } = await withLearner();
    await publishPoint("to-be");
    await publish("present-simple", ["present-simple"], easy("present-simple"));

    expect(await core.startMixedGrammarRun(learnerId, BE_OR_DO)).toBeNull();
    expect(await core.startMixedGrammarRun(learnerId, "khong-co")).toBeNull();
  });

  it("asks at most 2 exercises of a kind while the banks allow it", async () => {
    const { publish, start } = await withLearner();
    const kinds = (point: string): GrammarExerciseInput[] => {
      const about = { difficulty: 2 as const, point, explanation: "Vì vậy." };
      return Array.from({ length: 4 }, (_, i): GrammarExerciseInput[] => [
        { ...about, kind: "gap", prompt: `${point} gap ${i} ___.`, answers: ["right"] },
        { ...about, kind: "choice", prompt: `${point} choice ${i} ___.`, options: ["is", "am", "are", "be"], answer: 0 },
        { ...about, kind: "correction", prompt: `${point} correction ${i}.`, answers: ["Right."] },
        { ...about, kind: "judge", prompt: `${point} judge ${i}.`, correct: true, corrections: [] },
      ]).flat();
    };
    for (const point of ["to-be", "present-simple"]) await publish(point, [point], [...easy(point), ...kinds(point)]);

    const counts: Record<string, number> = {};
    for (const { kind } of (await start()).exercises) counts[kind] = (counts[kind] ?? 0) + 1;

    expect(counts).toEqual({ gap: 2, choice: 2, correction: 2, judge: 2 });
  });

  it("draws exercises never met first, those met in a lesson's Grammar Run counted as met", async () => {
    const { core, learnerId, publish, start, doLesson, finish } = await withLearner();
    const lesson = await publish("to-be", ["to-be"], [...easy("to-be"), ...gaps("to-be", 2, 8)]);
    await publish("present-simple", ["present-simple"], [...easy("present-simple"), ...gaps("present-simple", 2, 8)]);
    // A first run draws 4 of the 8 of difficulty 2.
    const first = (await core.startGrammarRun(learnerId, lesson.slug))!;
    await doLesson(lesson.slug, true);

    const mixed = await start();
    const met = new Set(promptsOf(first));
    expect(promptsOf(mixed).filter((prompt) => met.has(prompt))).toEqual([]);

    await finish(mixed);
    const seen = new Set(promptsOf(mixed));
    expect(promptsOf(await start()).filter((prompt) => seen.has(prompt))).toEqual([]);
  });

  it("counts its exercises as met when a lesson's Grammar Run is drawn", async () => {
    const { core, learnerId, publish, publishPoint, start, finish } = await withLearner();
    // The mixed run has 4 of the 8 of difficulty 2, and the lesson's first run needs 4.
    const lesson = await publish("to-be", ["to-be"], [...easy("to-be"), ...gaps("to-be", 2, 8)]);
    await publishPoint("present-simple");
    const mixed = await start();
    await finish(mixed);

    const met = new Set(promptsOf(mixed));
    const run = (await core.startGrammarRun(learnerId, lesson.slug))!;
    expect(promptsOf(run).filter((prompt) => prompt.startsWith("to-be 2"))).toHaveLength(4);
    expect(promptsOf(run).filter((prompt) => met.has(prompt))).toEqual([]);
  });

  it("does not tell the right answer nor the Grammar Point of an exercise not answered", async () => {
    const { publishPoint, start } = await withLearner();
    await publishPoint("to-be");
    await publishPoint("present-simple");

    const run = await start();

    expect(run.exercises.map(({ point, answered }) => ({ point, answered }))).toEqual(
      Array(8).fill({ point: null, answered: null }),
    );
    expect(JSON.stringify(run)).not.toMatch(/Vì vậy|right|Động từ to be|Thì hiện tại đơn/);
  });
});

describe("Answering in a Mixed Grammar Run", () => {
  it("tells how it went, why, and which Grammar Point it is about, there again when the run is picked up", async () => {
    const { core, learnerId, start, publishBoth } = await withLearner();
    await publishBoth();
    const run = await start();
    const [first, second] = run.exercises;

    const result = await core.answerMixedGrammarExercise(learnerId, run.runId, first.id, answerTo(first, true));

    const point = first.prompt.startsWith("to-be") ? "Động từ to be" : "Thì hiện tại đơn";
    const answered = { given: "right", right: true, answers: ["right"], explanation: "Vì vậy." };
    expect(result).toEqual({ ...answered, point, completed: null });
    const picked = await start();
    expect(picked.runId).toBe(run.runId);
    expect(promptsOf(picked)).toEqual(promptsOf(run));
    expect(picked.exercises[0]).toMatchObject({ answered, point });
    expect(picked.exercises[1]).toEqual({ ...second, answered: null, point: null });
  });

  it("completes the run with the last answer: its score, the best of the group, and half the lá of a lesson's run", async () => {
    const { core, learnerId, start, finish, publishBoth } = await withLearner();
    await publishBoth();

    // 8 answered and 6 right: (8 × 2 + 6) / 2.
    expect(await finish(await start(), 6)).toEqual({ right: 6, total: 8, xp: 11, best: { right: 6, total: 8 } });
    // (8 × 2 + 3) / 2, rounded down.
    expect(await finish(await start(), 3)).toEqual({ right: 3, total: 8, xp: 9, best: { right: 6, total: 8 } });
    expect((await core.xp(learnerId)).today).toBe(20);
  });

  it("completes no Grammar Lesson and begins none, and changes neither the Streak nor the Studied Days nor any Card", async () => {
    const { core, learnerId, start, finish, publishBoth } = await withLearner();
    await publishBoth();
    const [path, progress] = [await core.grammarPath(learnerId), await core.progress(learnerId)];

    await finish(await start(), 8);

    expect(await core.grammarPath(learnerId)).toEqual(path);
    expect(await core.progress(learnerId)).toEqual(progress);
  });

  it("brings an exercise answered wrong back in Grammar Review the next day, and none answered right", async () => {
    const { core, learnerId, start, finish, publishBoth, wait } = await withLearner();
    await publishBoth();
    const run = await start();
    await finish(run, 6);

    expect(await core.grammarReviewDue(learnerId)).toBe(0);
    wait(DAY);
    expect(promptsOf(await core.startGrammarReview(learnerId)).sort()).toEqual(promptsOf(run).slice(6).sort());
  });

  it("refuses an exercise already answered, a run of another Learner, and a run of a lesson", async () => {
    const { core, learnerId, signUp, start, publishBoth } = await withLearner();
    const lesson = await publishBoth();
    const run = await start();
    const [exercise] = run.exercises;
    const answer = answerTo(exercise, true);
    await core.answerMixedGrammarExercise(learnerId, run.runId, exercise.id, answer);
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;
    const lessonRun = (await core.startGrammarRun(learnerId, lesson.slug))!;

    await expect(core.answerMixedGrammarExercise(learnerId, run.runId, exercise.id, answer)).rejects.toThrow(GrammarExerciseAnsweredError);
    await expect(core.answerMixedGrammarExercise(other, run.runId, exercise.id, answer)).rejects.toThrow(GrammarRunCancelledError);
    await expect(
      core.answerMixedGrammarExercise(learnerId, lessonRun.runId, lessonRun.exercises[0].id, answer),
    ).rejects.toThrow(GrammarRunCancelledError);
  });
});

describe("A Mixed Grammar Run under way when an Operator changes a lesson", () => {
  it("goes on when exercises are added or moved, or one it does not have is removed", async () => {
    const { start, lessons } = await underWay();
    const run = await start();
    const asked = new Set(promptsOf(run));
    await lessons[0].edit((all) => [...gaps("to-be", 3, 9).slice(8), ...all.filter(({ prompt }) => asked.has(prompt) || prompt.startsWith("to-be 1"))]);

    expect(await start()).toEqual(run);
  });

  it("is cancelled when one of its exercises is removed, and a run of another group is not", async () => {
    const { core, learnerId, start, lessons, publishPoint } = await underWay();
    await publishPoint("present-continuous");
    const run = await start();
    const other = await start("hien-tai-don-hay-tiep-dien");
    const gone = run.exercises.find(({ prompt }) => prompt.startsWith("to-be"))!;
    await lessons[0].edit((all) => all.filter(({ id }) => id !== gone.id));

    await expect(
      core.answerMixedGrammarExercise(learnerId, run.runId, run.exercises[1].id, answerTo(run.exercises[1], true)),
    ).rejects.toThrow(GrammarRunCancelledError);
    const again = await start();
    expect(again.runId).not.toBe(run.runId);
    expect(promptsOf(again)).not.toContain(gone.prompt);
    expect(await start("hien-tai-don-hay-tiep-dien")).toEqual(other);
  });

  it("is cancelled when the right answer of one of its exercises changes", async () => {
    const { start, lessons } = await underWay();
    const run = await start();
    const changed = run.exercises.find(({ prompt }) => prompt.startsWith("to-be"))!;
    await lessons[0].edit((all) =>
      all.map((exercise) => (exercise.id === changed.id && exercise.kind === "gap" ? { ...exercise, answers: ["other"] } : exercise)),
    );

    expect((await start()).runId).not.toBe(run.runId);
  });

  it("goes on to its end when a lesson it draws from is hidden", async () => {
    const { operator, start, finish, lessons } = await underWay();
    const run = await start();
    await operator.hideGrammarLesson(lessons[0].id);

    expect(await finish(await start(), 8)).toMatchObject({ right: 8, total: 8 });
    expect(run.exercises).toHaveLength(8);
  });

  /** A Learner, and the lessons about to-be and present-simple, in that order. */
  async function underWay() {
    const test = await withLearner();
    const lessons = [await test.publishPoint("to-be"), await test.publishPoint("present-simple")];
    return { ...test, lessons };
  }
});

describe("The groups of Grammar Points to mix", () => {
  const namesOf = (groups: { name: string }[]) => groups.map(({ name }) => name);

  it("are those whose every Grammar Point has an exercise to draw, in the catalogue's order, none done yet", async () => {
    const { core, learnerId, publish, publishPoint } = await withLearner();
    expect(await core.grammarMixes(learnerId)).toEqual([]);
    await publishPoint("present-continuous");
    await publishPoint("present-simple");
    await publishPoint("to-be");
    // Too easy to be drawn.
    await publish("past-simple", ["past-simple"], easy("past-simple"));
    await publishPoint("past-continuous");

    expect(await core.grammarMixes(learnerId)).toEqual([
      { code: "be-hay-do", name: "Be hay do?", suggested: false, underWay: false, best: null },
      {
        code: "hien-tai-don-hay-tiep-dien",
        name: "Hiện tại đơn hay hiện tại tiếp diễn?",
        suggested: false,
        underWay: false,
        best: null,
      },
    ]);
  });

  it("leaves a group out while a lesson one of its Grammar Points needs is hidden", async () => {
    const { core, operator, learnerId, publishPoint } = await withLearner();
    const lesson = await publishPoint("to-be");
    await publishPoint("present-simple");
    await operator.hideGrammarLesson(lesson.id);

    expect(await core.grammarMixes(learnerId)).toEqual([]);
  });

  it("begin with those whose every Grammar Point has a lesson the Learner has completed", async () => {
    const { core, learnerId, publishPoint, doLesson } = await withLearner();
    await publishPoint("to-be");
    const simple = await publishPoint("present-simple");
    const continuous = await publishPoint("present-continuous");

    await doLesson(simple.slug, true);
    // Done, but not well enough to complete the lesson.
    await doLesson(continuous.slug, false);
    expect(namesOf(await core.grammarMixes(learnerId))).toEqual(["Be hay do?", "Hiện tại đơn hay hiện tại tiếp diễn?"]);

    await doLesson(continuous.slug, true);
    expect((await core.grammarMixes(learnerId)).map(({ name, suggested }) => [name, suggested])).toEqual([
      ["Hiện tại đơn hay hiện tại tiếp diễn?", true],
      ["Be hay do?", false],
    ]);
  });

  it("each keep the Learner's own best score, and tell when a run is under way", async () => {
    const { core, learnerId, signUp, start, finish, publishBoth } = await withLearner();
    await publishBoth();
    const group = async (learner = learnerId) => (await core.grammarMixes(learner))[0];
    await finish(await start(), 5);
    await finish(await start(), 2);
    expect(await group()).toMatchObject({ best: { right: 5, total: 8 }, underWay: false });

    const run = await start();
    // Opened alone, it is not begun.
    expect(await group()).toMatchObject({ underWay: false });
    await core.answerMixedGrammarExercise(learnerId, run.runId, run.exercises[0].id, answerTo(run.exercises[0], true));
    expect(await group()).toMatchObject({ best: { right: 5, total: 8 }, underWay: true });

    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;
    expect(await group(other)).toMatchObject({ best: null, underWay: false });
  });
});
