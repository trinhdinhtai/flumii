import { describe, expect, it } from "vitest";
import { GrammarExerciseAnsweredError, GrammarRunCancelledError, type GrammarAnswer, type GrammarExerciseInput, type GrammarRunToDo } from ".";
import { createFakeWordAudio, createTestCore, fullBank, inOrderOf } from "./testing";

const now = new Date("2026-12-18T08:00:00Z");

const EXERCISES: GrammarExerciseInput[] = [
  choice("She ___ a teacher.", ["is", "am", "are", "be"], 0, "Chủ ngữ số ít dùng is."),
  choice("They ___ here.", ["is", "am", "are", "be"], 2, "Chủ ngữ số nhiều dùng are."),
  choice("I ___ tired.", ["is", "am", "are", "be"], 1, "Với I dùng am."),
];

function choice(prompt: string, options: string[], answer: number, explanation: string): GrammarExerciseInput {
  return { kind: "choice", prompt, options, answer, explanation };
}

function gap(prompt: string, answers: string[], explanation: string): GrammarExerciseInput {
  return { kind: "gap", prompt, answers, explanation };
}

function order(prompt: string, pieces: string[], end: string, orders: string[][], explanation: string): GrammarExerciseInput {
  return { kind: "order", prompt, pieces, end, orders, explanation };
}

/**
 * A published Grammar Lesson with `exercises` in a bank as large as a run,
 * and a signed-in Learner. `start` begins a run of it, or picks it up, and
 * gives its exercises in the order of `exercises`, the rest of the bank after them.
 */
async function withLesson(exercises = EXERCISES, title = "Động từ to be") {
  const { wordAudio } = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio });
  const operator = await test.signInOperator();
  const slug = await publish(operator, title, fullBank(exercises));
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  const start = async (learnerId: string, slug: string) =>
    inOrderOf(exercises, (await test.core.startGrammarRun(learnerId, slug))!);
  return { ...test, operator, slug, learnerId, start };
}

/**
 * A Learner who has completed a first Grammar Run of a lesson, so that the
 * next, which `start` begins or picks up, has `exercises`, never in a first
 * run. They come first in it, in the order given.
 */
async function withLaterRun(exercises: GrammarExerciseInput[]) {
  const test = await withLesson([...exercises, ...fullBank([])]);
  const { core, learnerId, slug } = test;
  const start = async () => inOrderOf(exercises, (await core.startGrammarRun(learnerId, slug))!);
  const first = await start();
  for (const { id } of first.exercises) {
    await core.answerGrammarExercise(learnerId, first.runId, id, { kind: "gap", text: "right" });
  }
  return { ...test, start };
}

type Operator = Awaited<ReturnType<Awaited<ReturnType<typeof createTestCore>>["signInOperator"]>>;

async function publish(operator: Operator, title: string, exercises: GrammarExerciseInput[], level = "A1" as const) {
  const { id, slug } = await operator.createGrammarLesson({ title, level });
  await operator.saveGrammarLesson(id, {
    title,
    level,
    explanation: "Dùng để nói ai là gì.",
    examples: [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }],
    exercises,
  });
  await operator.generateGrammarAudio(id);
  expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  return slug;
}

/** Where the option `text` of the exercise `number` (from 0) is shown in `run`. */
function shownAt(run: GrammarRunToDo, number: number, text: string) {
  return optionsOf(run, number).indexOf(text);
}
/** The options of the multiple choice exercise `number` (from 0) of `run`, as it shows them. */
function optionsOf(run: GrammarRunToDo, number: number): string[] {
  const exercise = run.exercises[number];
  if (exercise.kind !== "choice") throw new Error(`Exercise ${number} is not multiple choice`);
  return exercise.options;
}
/** The pieces of the word order exercise `number` (from 0) of `run`, as it shows them. */
function piecesOf(run: GrammarRunToDo, number: number): string[] {
  const exercise = run.exercises[number];
  if (exercise.kind !== "order") throw new Error(`Exercise ${number} is not word order`);
  return exercise.pieces;
}

describe("Doing a Grammar Lesson's exercises", () => {
  it("begins a Grammar Run showing each exercise with its four options, none answered", async () => {
    const { core, start, slug, learnerId } = await withLesson();

    const run = await start(learnerId, slug);

    expect((await core.grammarLesson(slug))!.exerciseCount).toBe(8);
    expect(run.exercises).toHaveLength(8);
    expect(run.exercises.slice(0, 3).map(({ prompt, answered }, i) => ({ prompt, options: [...optionsOf(run, i)].sort(), answered }))).toEqual([
      { prompt: "She ___ a teacher.", options: ["am", "are", "be", "is"], answered: null },
      { prompt: "They ___ here.", options: ["am", "are", "be", "is"], answered: null },
      { prompt: "I ___ tired.", options: ["am", "are", "be", "is"], answered: null },
    ]);
  });

  it("shuffles the options for each Grammar Run", async () => {
    const { core, start, slug, signUp } = await withLesson([choice("Pick.", ["a", "b", "c", "d"], 0, "Vì a.")]);
    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      orders.add(optionsOf(await start(learnerId, slug), 0).join());
    }

    expect(orders.size).toBeGreaterThan(1);
  });

  it("picks the Grammar Run up again with its options in the same order and its answers kept", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const begun = await start(learnerId, slug);
    await core.answerGrammarExercise(learnerId, begun.runId, begun.exercises[0].id, {
      kind: "choice",
      option: shownAt(begun, 0, "am"),
    });

    const picked = await start(learnerId, slug);

    expect(picked.runId).toBe(begun.runId);
    expect(EXERCISES.map((_, i) => optionsOf(picked, i))).toEqual(EXERCISES.map((_, i) => optionsOf(begun, i)));
    expect(picked.exercises.slice(0, 3).map(({ answered }) => answered)).toEqual([
      { chosen: shownAt(begun, 0, "am"), right: false, answer: shownAt(begun, 0, "is"), explanation: "Chủ ngữ số ít dùng is." },
      null,
      null,
    ]);
  });

  it("tells at once whether an answer is right, which option is, and why", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const run = await start(learnerId, slug);

    expect(
      await core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, {
        kind: "choice",
        option: shownAt(run, 1, "are"),
      }),
    ).toEqual({
      chosen: shownAt(run, 1, "are"),
      right: true,
      answer: shownAt(run, 1, "are"),
      explanation: "Chủ ngữ số nhiều dùng are.",
      completed: null,
    });
  });

  it("refuses a second answer to the same exercise in a Grammar Run", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const run = await start(learnerId, slug);
    const exerciseId = run.exercises[0].id;
    await core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "choice", option: shownAt(run, 0, "am") });

    await expect(
      core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "choice", option: shownAt(run, 0, "is") }),
    ).rejects.toThrow(GrammarExerciseAnsweredError);
    expect((await start(learnerId, slug)).exercises[0].answered).toMatchObject({ right: false });
  });

  it("completes the Grammar Run once every exercise is answered, scored right of all, however few are right", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const run = await start(learnerId, slug);

    const results = await answerAll(core, learnerId, run, ["is", "is", "is"]);

    expect(results.map((result) => result!.completed)).toEqual([
      ...Array(7).fill(null),
      { right: 1, total: 8, xp: 17, passed: false, lessonCompleted: false },
    ]);
  });

  it("begins a new Grammar Run when the lesson is done again", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const first = await start(learnerId, slug);
    await answerAll(core, learnerId, first, ["is", "are", "am"]);

    const again = await start(learnerId, slug);

    expect(again.runId).not.toBe(first.runId);
    expect(again.exercises.every(({ answered }) => answered === null)).toBe(true);
  });

  it("refuses to answer in another Learner's Grammar Run", async () => {
    const { core, start, slug, learnerId, signUp } = await withLesson();
    const run = await start(learnerId, slug);
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;

    await expect(
      core.answerGrammarExercise(other, run.runId, run.exercises[0].id, { kind: "choice", option: 0 }),
    ).rejects.toThrow(GrammarRunCancelledError);
    expect((await start(learnerId, slug)).exercises[0].answered).toBeNull();
  });

  it("does not begin a Grammar Run of a draft", async () => {
    const { core, operator, learnerId } = await withLesson();
    const { slug: draft } = await operator.createGrammarLesson({ title: "Bản nháp", level: "A1" });

    expect(await core.startGrammarRun(learnerId, draft)).toBeNull();
  });
});

describe("Answering a gap Grammar Exercise", () => {
  const GAP = gap("She ___ like coffee.", ["don't", "do not"], "Phủ định với she dùng doesn't.");

  it("shows the gap exercise with its prompt alone, not answered", async () => {
    const { start, slug, learnerId } = await withLesson([GAP]);

    expect((await start(learnerId, slug)).exercises[0]).toEqual({
      id: expect.any(String),
      kind: "gap",
      prompt: "She ___ like coffee.",
      answered: null,
    });
  });

  it("marks right any accepted answer, whatever its letter case, extra spaces or punctuation at its end", async () => {
    const { core, start, slug, signUp } = await withLesson([GAP]);
    const typed = ["don't", "DON'T", "  do   not ", "Do not.", "don’t!", "do not ?"];

    const results = [];
    for (const [i, text] of typed.entries()) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      const run = await start(learnerId, slug);
      results.push((await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text }))!.right);
    }

    expect(results).toEqual(typed.map(() => true));
  });

  it("marks right an answer in full for one accepted as a contraction, and the whole sentence typed again", async () => {
    const { core, start, slug, signUp } = await withLesson([gap("If so, she ___ here. (be, phủ định)", ["isn't"], "Phủ định.")]);
    const typed = ["is not", "if so she is not here", "is"];

    const results = [];
    for (const [i, text] of typed.entries()) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      const run = await start(learnerId, slug);
      results.push((await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text }))!.right);
    }

    expect(results).toEqual([true, true, false]);
  });

  it("marks wrong any other answer, and tells the accepted answers and why, kept when picked up again", async () => {
    const { core, start, slug, learnerId } = await withLesson([GAP, ...EXERCISES]);
    const run = await start(learnerId, slug);

    const result = await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, {
      kind: "gap",
      text: " doesn't  ",
    });

    const answered = {
      given: "doesn't",
      right: false,
      answers: ["don't", "do not"],
      explanation: "Phủ định với she dùng doesn't.",
    };
    expect(result).toEqual({ ...answered, completed: null });
    expect((await start(learnerId, slug)).exercises[0].answered).toEqual(answered);
  });

  it("does not take a blank answer or one to a multiple choice exercise", async () => {
    const { core, start, slug, learnerId } = await withLesson([GAP, ...EXERCISES]);
    const run = await start(learnerId, slug);

    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text: "  . " }),
    ).rejects.toThrow(/blank/);
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "is" }),
    ).rejects.toThrow(/kind/);
    expect((await start(learnerId, slug)).exercises.every(({ answered }) => answered === null)).toBe(true);
  });

  it("counts a gap exercise in the Grammar Run's score like any other", async () => {
    const { core, start, slug, learnerId } = await withLesson([GAP, EXERCISES[0]]);
    const run = await start(learnerId, slug);

    await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text: "Don't" });
    const rest = { ...run, exercises: run.exercises.slice(1) };
    const last = (await answerAll(core, learnerId, rest, ["am"])).at(-1);

    expect(last!.completed).toMatchObject({ right: 1, total: 8, xp: 17 });
  });
});

describe("Answering an error correction Grammar Exercise", () => {
  const CORRECTION: GrammarExerciseInput = {
    kind: "correction",
    prompt: "If it will rain, we won't go.",
    answers: ["If it rains, we won't go.", "We won't go if it rains."],
    explanation: "Sau if dùng thì hiện tại đơn.",
  };

  it("shows the wrong sentence alone, not answered", async () => {
    const { start } = await withLaterRun([CORRECTION]);

    expect((await start()).exercises[0]).toEqual({
      id: expect.any(String),
      kind: "correction",
      prompt: "If it will rain, we won't go.",
      answered: null,
    });
  });

  it("marks right any accepted sentence, past letter case, commas, end punctuation and contractions", async () => {
    const { core, start, learnerId } = await withLaterRun([CORRECTION]);
    const run = await start();

    const result = await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, {
      kind: "correction",
      text: " we will not go,  if it rains ",
    });

    const answered = {
      given: "we will not go, if it rains",
      right: true,
      answers: ["If it rains, we won't go.", "We won't go if it rains."],
      explanation: "Sau if dùng thì hiện tại đơn.",
    };
    expect(result).toEqual({ ...answered, completed: null });
    expect((await start()).exercises[0].answered).toEqual(answered);
  });

  it("marks wrong the sentence left as it was, or only its corrected words", async () => {
    const { core, start, learnerId } = await withLaterRun([CORRECTION, { ...CORRECTION, prompt: "If it rained, we won't go." }]);
    const run = await start();

    for (const [i, text] of ["If it will rain, we won't go.", "it rains"].entries()) {
      await expect(
        core.answerGrammarExercise(learnerId, run.runId, run.exercises[i].id, { kind: "correction", text }),
      ).resolves.toMatchObject({ right: false });
    }
  });

  it("does not take a blank answer or one of another kind", async () => {
    const { core, start, learnerId } = await withLaterRun([CORRECTION]);
    const run = await start();
    const answer = (answer: GrammarAnswer) => core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, answer);

    await expect(answer({ kind: "correction", text: " . " })).rejects.toThrow(/blank/);
    await expect(answer({ kind: "gap", text: "If it rains, we won't go." })).rejects.toThrow(/kind/);
    expect((await start()).exercises[0].answered).toBeNull();
  });
});

describe("Answering a rewriting Grammar Exercise", () => {
  const REWRITE: GrammarExerciseInput = {
    kind: "rewrite",
    prompt: "Study hard or you will fail.",
    instruction: "Bắt đầu bằng If.",
    answers: ["If you don't study hard, you will fail.", "If you don't study hard, you'll fail the exam."],
    explanation: "Điều kiện loại 1.",
  };

  it("shows the first sentence and what to do with it, not answered", async () => {
    const { start } = await withLaterRun([REWRITE]);

    expect((await start()).exercises[0]).toEqual({
      id: expect.any(String),
      kind: "rewrite",
      prompt: "Study hard or you will fail.",
      instruction: "Bắt đầu bằng If.",
      answered: null,
    });
  });

  it.each([
    ["if you do not study hard you'll fail", true],
    ["Study hard or you will fail.", false],
  ])("grades %j as right: %s, telling every accepted sentence and why", async (text, right) => {
    const { core, start, learnerId } = await withLaterRun([REWRITE]);
    const run = await start();

    const result = await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "rewrite", text });

    const answered = { given: text, right, answers: REWRITE.answers, explanation: "Điều kiện loại 1." };
    expect(result).toEqual({ ...answered, completed: null });
    expect((await start()).exercises[0].answered).toEqual(answered);
  });
});

describe("Answering a word order Grammar Exercise", () => {
  const ORDER = order(
    "Hôm qua tôi đã đi học.",
    ["I", "went", "to school", "yesterday"],
    ".",
    [
      ["Yesterday", "I", "went", "to school"],
      ["I", "went", "to school", "yesterday"],
    ],
    "Trạng từ chỉ thời gian đứng đầu hoặc cuối câu.",
  );

  /** The pieces, as `run` shows them, of its exercise `number`, put as `texts`. */
  function put(run: GrammarRunToDo, number: number, texts: string[]): GrammarAnswer {
    const shown = piecesOf(run, number);
    return { kind: "order", pieces: texts.map((text) => shown.indexOf(text)) };
  }

  it("shows the pieces in a shuffled order and the end, kept when picked up again", async () => {
    const { core, start, slug, learnerId, signUp } = await withLesson([ORDER]);
    const run = await start(learnerId, slug);

    expect(run.exercises[0]).toEqual({
      id: expect.any(String),
      kind: "order",
      prompt: "Hôm qua tôi đã đi học.",
      pieces: expect.any(Array),
      end: ".",
      answered: null,
    });
    expect([...piecesOf(run, 0)].sort()).toEqual(["I", "to school", "went", "yesterday"]);
    expect(piecesOf(await start(learnerId, slug), 0)).toEqual(piecesOf(run, 0));

    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const other = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      orders.add(piecesOf(await start(other, slug), 0).join());
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("never shows the pieces already in a right order", async () => {
    const { core, start, slug, signUp } = await withLesson([
      order("Tôi đang ở đây.", ["I", "am", "here"], ".", [["I", "am", "here"], ["Here", "I", "am"]], "Giải thích."),
    ]);

    const shown = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      shown.add(piecesOf(await start(learnerId, slug), 0).join(" ").toLowerCase());
    }

    expect(shown.has("i am here")).toBe(false);
    expect(shown.has("here i am")).toBe(false);
    expect(shown.size).toBeGreaterThan(1);
  });

  it("marks right a sentence in any of the right orders, whatever its letter case", async () => {
    const { core, start, slug, signUp } = await withLesson([ORDER]);
    const sentences = [
      ["yesterday", "I", "went", "to school"],
      ["I", "went", "to school", "yesterday"],
      ["went", "I", "to school", "yesterday"],
    ];

    const results = [];
    for (const [i, texts] of sentences.entries()) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      const run = await start(learnerId, slug);
      results.push((await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, put(run, 0, texts)))!.right);
    }

    expect(results).toEqual([true, true, false]);
  });

  it("tells the sentence put, the right orders and why, kept when picked up again", async () => {
    const { core, start, slug, learnerId } = await withLesson([ORDER, ...EXERCISES]);
    const run = await start(learnerId, slug);

    const result = await core.answerGrammarExercise(
      learnerId,
      run.runId,
      run.exercises[0].id,
      put(run, 0, ["went", "I", "yesterday", "to school"]),
    );

    const answered = {
      given: ["went", "I", "yesterday", "to school"],
      right: false,
      orders: [
        ["Yesterday", "I", "went", "to school"],
        ["I", "went", "to school", "yesterday"],
      ],
      explanation: "Trạng từ chỉ thời gian đứng đầu hoặc cuối câu.",
    };
    expect(result).toEqual({ ...answered, completed: null });
    expect((await start(learnerId, slug)).exercises[0].answered).toEqual(answered);
  });

  it("does not take a sentence that leaves out or repeats a piece", async () => {
    const { core, start, slug, learnerId } = await withLesson([ORDER, ...EXERCISES]);
    const run = await start(learnerId, slug);
    const answer = (pieces: number[]) =>
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "order", pieces });

    await expect(answer([0, 1, 2])).rejects.toThrow(/every piece/);
    await expect(answer([0, 1, 2, 2])).rejects.toThrow(/every piece/);
    await expect(answer([0, 1, 2, 4])).rejects.toThrow(/every piece/);
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "order", pieces: [0, 1, 2, 3] }),
    ).rejects.toThrow(/kind/);
    expect((await start(learnerId, slug)).exercises.every(({ answered }) => !answered)).toBe(true);
  });
});

describe("Completing a Grammar Lesson", () => {
  /**
   * A lesson of eight gap exercises. `finish` does a run of it with `right`
   * of them right, going on with the one under way; `begin` answers one
   * exercise right in a new run; `standing` is how the Learner stands with it.
   */
  async function withFinish() {
    const { core, start, slug, learnerId } = await withLesson([]);
    const standing = async () => {
      const { status, completed, best } = (await core.grammarPath(learnerId))[0].lessons[0];
      return { status, completed, best };
    };
    const finish = async (right: number) => {
      const run = await start(learnerId, slug);
      let last;
      for (const [i, { id, answered }] of run.exercises.entries()) {
        if (answered) continue;
        const text = i < right ? "right" : "wrong";
        last = await core.answerGrammarExercise(learnerId, run.runId, id, { kind: "gap", text });
      }
      return last!.completed;
    };
    const begin = async () => {
      const run = await start(learnerId, slug);
      await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text: "right" });
    };
    return { standing, finish, begin };
  }

  it("takes a run with 6 of 8 right: 5 leaves the lesson practiced, with its score and its lá", async () => {
    const { standing, finish } = await withFinish();

    expect(await finish(5)).toEqual({ right: 5, total: 8, xp: 21, passed: false, lessonCompleted: false });
    expect(await standing()).toEqual({ status: "practiced", completed: false, best: { right: 5, total: 8 } });

    expect(await finish(6)).toEqual({ right: 6, total: 8, xp: 11, passed: true, lessonCompleted: true });
    expect(await standing()).toEqual({ status: "completed", completed: true, best: { right: 6, total: 8 } });
  });

  it("is kept, with the best score, whatever a later run scores", async () => {
    const { standing, finish } = await withFinish();
    await finish(7);

    expect(await finish(2)).toMatchObject({ right: 2, passed: false, lessonCompleted: true });
    expect(await standing()).toEqual({ status: "completed", completed: true, best: { right: 7, total: 8 } });
  });

  it("is kept while a new run is under way, which alone completes nothing", async () => {
    const { standing, finish, begin } = await withFinish();
    await finish(5);
    await begin();
    expect(await standing()).toEqual({ status: "in-progress", completed: false, best: { right: 5, total: 8 } });

    await finish(8);
    await begin();
    expect(await standing()).toEqual({ status: "in-progress", completed: true, best: { right: 8, total: 8 } });
  });
});

describe("Grammar Runs on the path", () => {
  it("shows each lesson not begun, under way once answered, or practiced, with its best score", async () => {
    const { core, start, operator, learnerId } = await withLesson();
    const slugs = ["Bài hai", "Bài ba"];
    for (const title of slugs) await publish(operator, title, fullBank(EXERCISES));

    const [{ slug: first }, { slug: second }, { slug: third }] = (await core.grammarPath(learnerId))[0].lessons;
    // Opened but not answered: not begun yet.
    await start(learnerId, third);
    const underWay = await start(learnerId, second);
    await core.answerGrammarExercise(learnerId, underWay.runId, underWay.exercises[0].id, { kind: "choice", option: 0 });
    let run = await start(learnerId, first);
    await answerAll(core, learnerId, run, ["is", "are", "am"]);
    run = await start(learnerId, first);
    await answerAll(core, learnerId, run, ["is", "is", "is"]);

    expect((await core.grammarPath(learnerId))[0].lessons.map(({ status, best }) => ({ status, best }))).toEqual([
      { status: "practiced", best: { right: 3, total: 8 } },
      { status: "in-progress", best: null },
      { status: "not-started", best: null },
    ]);
  });

  it("keeps the best score, not the latest, and shows another Learner's runs to no one", async () => {
    const { core, start, slug, learnerId, signUp } = await withLesson();
    for (const answers of [["is", "is", "is"], ["is", "are", "is"], ["am", "am", "am"]]) {
      await answerAll(core, learnerId, await start(learnerId, slug), answers);
    }
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;

    expect((await core.grammarPath(learnerId))[0].lessons[0]).toMatchObject({
      status: "practiced",
      best: { right: 2, total: 8 },
    });
    expect((await core.grammarPath(other))[0].lessons[0]).toMatchObject({ status: "not-started", best: null });
  });
});

describe("Grammar Runs on the path, done again", () => {
  it("shows a practiced lesson under way again once a new run has an answer, keeping its best score", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    await answerAll(core, learnerId, await start(learnerId, slug), ["is", "are", "is"]);
    const again = await start(learnerId, slug);
    await core.answerGrammarExercise(learnerId, again.runId, again.exercises[0].id, {
      kind: "choice",
      option: shownAt(again, 0, "am"),
    });

    expect((await core.grammarPath(learnerId))[0].lessons[0]).toMatchObject({
      status: "in-progress",
      best: { right: 2, total: 8 },
    });
  });
});

describe("Earning lá for a Grammar Run", () => {
  it("earns 2 lá for each exercise answered and 1 more for each right, once, when the run is completed", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const run = await start(learnerId, slug);

    const results = await answerAll(core, learnerId, run, ["is", "are", "is"]);

    expect(results.map((result) => result!.completed?.xp ?? null)).toEqual([...Array(7).fill(null), 18]);
    expect(await core.xp(learnerId)).toEqual({ today: 18, week: 18, total: 18 });
  });

  it("earns half, rounded down, from the second completed run of a lesson on, however the first went", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const earned = [];
    for (const answers of [["am", "am", "is"], ["is", "are", "am"], ["is", "are", "am"]]) {
      earned.push((await answerAll(core, learnerId, await start(learnerId, slug), answers)).at(-1)!.completed);
    }

    expect(earned).toMatchObject([
      { right: 0, total: 8, xp: 16 },
      { right: 3, total: 8, xp: 9 },
      { right: 3, total: 8, xp: 9 },
    ]);
    expect((await core.xp(learnerId)).total).toBe(16 + 9 + 9);
  });

  it("changes neither the Streak nor the Studied Days", async () => {
    const { core, start, slug, learnerId } = await withLesson();
    const before = await core.progress(learnerId);

    await answerAll(core, learnerId, await start(learnerId, slug), ["is", "are", "am"]);

    expect(await core.progress(learnerId)).toEqual(before);
  });
});

type TestCore = Awaited<ReturnType<typeof withLesson>>["core"];

/** Answers the first exercises of `run` with the options `texts`, the rest of its bank wrong, and tells how each went. */
async function answerAll(core: TestCore, learnerId: string, run: GrammarRunToDo, texts: string[]) {
  const results = [];
  for (const [i, { id }] of run.exercises.entries()) {
    const answer: GrammarAnswer =
      i < texts.length ? { kind: "choice", option: shownAt(run, i, texts[i]) } : { kind: "gap", text: "wrong" };
    results.push(await core.answerGrammarExercise(learnerId, run.runId, id, answer));
  }
  return results;
}
