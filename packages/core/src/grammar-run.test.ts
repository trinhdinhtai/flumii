import { describe, expect, it } from "vitest";
import { GrammarExerciseAnsweredError, GrammarRunCancelledError, type GrammarAnswer, type GrammarExerciseInput, type GrammarRunToDo } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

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

/** A published Grammar Lesson with `exercises`, and a signed-in Learner. */
async function withLesson(exercises = EXERCISES, title = "Động từ to be") {
  const { wordAudio } = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio });
  const operator = await test.signInOperator();
  const slug = await publish(operator, title, exercises);
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  return { ...test, operator, slug, learnerId };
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
    const { core, slug, learnerId } = await withLesson();

    const run = await core.startGrammarRun(learnerId, slug);

    expect((await core.grammarLesson(slug))!.exerciseCount).toBe(3);
    expect(run!.exercises.map(({ prompt, answered }, i) => ({ prompt, options: [...optionsOf(run!, i)].sort(), answered }))).toEqual([
      { prompt: "She ___ a teacher.", options: ["am", "are", "be", "is"], answered: null },
      { prompt: "They ___ here.", options: ["am", "are", "be", "is"], answered: null },
      { prompt: "I ___ tired.", options: ["am", "are", "be", "is"], answered: null },
    ]);
  });

  it("shuffles the options for each Grammar Run", async () => {
    const { core, slug, signUp } = await withLesson([choice("Pick.", ["a", "b", "c", "d"], 0, "Vì a.")]);
    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      orders.add(optionsOf((await core.startGrammarRun(learnerId, slug))!, 0).join());
    }

    expect(orders.size).toBeGreaterThan(1);
  });

  it("picks the Grammar Run up again with its options in the same order and its answers kept", async () => {
    const { core, slug, learnerId } = await withLesson();
    const begun = (await core.startGrammarRun(learnerId, slug))!;
    await core.answerGrammarExercise(learnerId, begun.runId, begun.exercises[0].id, {
      kind: "choice",
      option: shownAt(begun, 0, "am"),
    });

    const picked = (await core.startGrammarRun(learnerId, slug))!;

    expect(picked.runId).toBe(begun.runId);
    expect(picked.exercises.map((_, i) => optionsOf(picked, i))).toEqual(begun.exercises.map((_, i) => optionsOf(begun, i)));
    expect(picked.exercises.map(({ answered }) => answered)).toEqual([
      { chosen: shownAt(begun, 0, "am"), right: false, answer: shownAt(begun, 0, "is"), explanation: "Chủ ngữ số ít dùng is." },
      null,
      null,
    ]);
  });

  it("tells at once whether an answer is right, which option is, and why", async () => {
    const { core, slug, learnerId } = await withLesson();
    const run = (await core.startGrammarRun(learnerId, slug))!;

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
    const { core, slug, learnerId } = await withLesson();
    const run = (await core.startGrammarRun(learnerId, slug))!;
    const exerciseId = run.exercises[0].id;
    await core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "choice", option: shownAt(run, 0, "am") });

    await expect(
      core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "choice", option: shownAt(run, 0, "is") }),
    ).rejects.toThrow(GrammarExerciseAnsweredError);
    expect((await core.startGrammarRun(learnerId, slug))!.exercises[0].answered).toMatchObject({ right: false });
  });

  it("completes the Grammar Run once every exercise is answered, scored right of all, with no pass mark", async () => {
    const { core, slug, learnerId } = await withLesson();
    const run = (await core.startGrammarRun(learnerId, slug))!;

    const results = [];
    for (const [i, text] of ["is", "is", "is"].entries()) {
      results.push(
        await core.answerGrammarExercise(learnerId, run.runId, run.exercises[i].id, {
          kind: "choice",
          option: shownAt(run, i, text),
        }),
      );
    }

    expect(results.map((result) => result!.completed)).toEqual([null, null, { right: 1, total: 3, xp: 7 }]);
  });

  it("begins a new Grammar Run when the lesson is done again", async () => {
    const { core, slug, learnerId } = await withLesson();
    const first = (await core.startGrammarRun(learnerId, slug))!;
    await answerAll(core, learnerId, first, ["is", "are", "am"]);

    const again = (await core.startGrammarRun(learnerId, slug))!;

    expect(again.runId).not.toBe(first.runId);
    expect(again.exercises.every(({ answered }) => answered === null)).toBe(true);
  });

  it("refuses to answer in another Learner's Grammar Run", async () => {
    const { core, slug, learnerId, signUp } = await withLesson();
    const run = (await core.startGrammarRun(learnerId, slug))!;
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;

    await expect(
      core.answerGrammarExercise(other, run.runId, run.exercises[0].id, { kind: "choice", option: 0 }),
    ).rejects.toThrow(GrammarRunCancelledError);
    expect((await core.startGrammarRun(learnerId, slug))!.exercises[0].answered).toBeNull();
  });

  it("does not begin a Grammar Run of a draft, or of a lesson without exercises", async () => {
    const { core, operator, learnerId } = await withLesson();
    const { slug: draft } = await operator.createGrammarLesson({ title: "Bản nháp", level: "A1" });
    const empty = await publish(operator, "Không có bài tập", []);

    expect(await core.startGrammarRun(learnerId, draft)).toBeNull();
    expect(await core.startGrammarRun(learnerId, empty)).toBeNull();
  });
});

describe("Answering a gap Grammar Exercise", () => {
  const GAP = gap("She ___ like coffee.", ["don't", "do not"], "Phủ định với she dùng doesn't.");

  it("shows the gap exercise with its prompt alone, not answered", async () => {
    const { core, slug, learnerId } = await withLesson([GAP]);

    expect((await core.startGrammarRun(learnerId, slug))!.exercises).toEqual([
      { id: expect.any(String), kind: "gap", prompt: "She ___ like coffee.", answered: null },
    ]);
  });

  it("marks right any accepted answer, whatever its letter case, extra spaces or punctuation at its end", async () => {
    const { core, slug, signUp } = await withLesson([GAP]);
    const typed = ["don't", "DON'T", "  do   not ", "Do not.", "don’t!", "do not ?"];

    const results = [];
    for (const [i, text] of typed.entries()) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      const run = (await core.startGrammarRun(learnerId, slug))!;
      results.push((await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text }))!.right);
    }

    expect(results).toEqual(typed.map(() => true));
  });

  it("marks right an answer in full for one accepted as a contraction, and the whole sentence typed again", async () => {
    const { core, slug, signUp } = await withLesson([gap("If so, she ___ here. (be, phủ định)", ["isn't"], "Phủ định.")]);
    const typed = ["is not", "if so she is not here", "is"];

    const results = [];
    for (const [i, text] of typed.entries()) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      const run = (await core.startGrammarRun(learnerId, slug))!;
      results.push((await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text }))!.right);
    }

    expect(results).toEqual([true, true, false]);
  });

  it("marks wrong any other answer, and tells the accepted answers and why, kept when picked up again", async () => {
    const { core, slug, learnerId } = await withLesson([GAP, ...EXERCISES]);
    const run = (await core.startGrammarRun(learnerId, slug))!;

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
    expect((await core.startGrammarRun(learnerId, slug))!.exercises[0].answered).toEqual(answered);
  });

  it("does not take a blank answer or one to a multiple choice exercise", async () => {
    const { core, slug, learnerId } = await withLesson([GAP, ...EXERCISES]);
    const run = (await core.startGrammarRun(learnerId, slug))!;

    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text: "  . " }),
    ).rejects.toThrow(/blank/);
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "is" }),
    ).rejects.toThrow(/kind/);
    expect((await core.startGrammarRun(learnerId, slug))!.exercises.map(({ answered }) => answered)).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("counts a gap exercise in the Grammar Run's score like any other", async () => {
    const { core, slug, learnerId } = await withLesson([GAP, EXERCISES[0]]);
    const run = (await core.startGrammarRun(learnerId, slug))!;

    await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text: "Don't" });
    const last = await core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, {
      kind: "choice",
      option: shownAt(run, 1, "am"),
    });

    expect(last!.completed).toEqual({ right: 1, total: 2, xp: 5 });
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
    const { core, slug, learnerId, signUp } = await withLesson([ORDER]);
    const run = (await core.startGrammarRun(learnerId, slug))!;

    expect(run.exercises).toEqual([
      { id: expect.any(String), kind: "order", prompt: "Hôm qua tôi đã đi học.", pieces: expect.any(Array), end: ".", answered: null },
    ]);
    expect([...piecesOf(run, 0)].sort()).toEqual(["I", "to school", "went", "yesterday"]);
    expect(piecesOf((await core.startGrammarRun(learnerId, slug))!, 0)).toEqual(piecesOf(run, 0));

    const orders = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const other = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      orders.add(piecesOf((await core.startGrammarRun(other, slug))!, 0).join());
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("never shows the pieces already in a right order", async () => {
    const { core, slug, signUp } = await withLesson([
      order("Tôi đang ở đây.", ["I", "am", "here"], ".", [["I", "am", "here"], ["Here", "I", "am"]], "Giải thích."),
    ]);

    const shown = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      shown.add(piecesOf((await core.startGrammarRun(learnerId, slug))!, 0).join(" ").toLowerCase());
    }

    expect(shown.has("i am here")).toBe(false);
    expect(shown.has("here i am")).toBe(false);
    expect(shown.size).toBeGreaterThan(1);
  });

  it("marks right a sentence in any of the right orders, whatever its letter case", async () => {
    const { core, slug, signUp } = await withLesson([ORDER]);
    const sentences = [
      ["yesterday", "I", "went", "to school"],
      ["I", "went", "to school", "yesterday"],
      ["went", "I", "to school", "yesterday"],
    ];

    const results = [];
    for (const [i, texts] of sentences.entries()) {
      const learnerId = (await core.ensureLearner(await signUp(`l${i}@example.com`))).id;
      const run = (await core.startGrammarRun(learnerId, slug))!;
      results.push((await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, put(run, 0, texts)))!.right);
    }

    expect(results).toEqual([true, true, false]);
  });

  it("tells the sentence put, the right orders and why, kept when picked up again", async () => {
    const { core, slug, learnerId } = await withLesson([ORDER, ...EXERCISES]);
    const run = (await core.startGrammarRun(learnerId, slug))!;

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
    expect((await core.startGrammarRun(learnerId, slug))!.exercises[0].answered).toEqual(answered);
  });

  it("does not take a sentence that leaves out or repeats a piece", async () => {
    const { core, slug, learnerId } = await withLesson([ORDER, ...EXERCISES]);
    const run = (await core.startGrammarRun(learnerId, slug))!;
    const answer = (pieces: number[]) =>
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "order", pieces });

    await expect(answer([0, 1, 2])).rejects.toThrow(/every piece/);
    await expect(answer([0, 1, 2, 2])).rejects.toThrow(/every piece/);
    await expect(answer([0, 1, 2, 4])).rejects.toThrow(/every piece/);
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "order", pieces: [0, 1, 2, 3] }),
    ).rejects.toThrow(/kind/);
    expect((await core.startGrammarRun(learnerId, slug))!.exercises.every(({ answered }) => !answered)).toBe(true);
  });
});

describe("Grammar Runs on the path", () => {
  it("shows each lesson not begun, under way once answered, or completed, with its best score", async () => {
    const { core, operator, learnerId } = await withLesson();
    const slugs = ["Bài hai", "Bài ba"];
    for (const title of slugs) await publish(operator, title, EXERCISES);

    const [{ slug: first }, { slug: second }, { slug: third }] = (await core.grammarPath(learnerId))[0].lessons;
    // Opened but not answered: not begun yet.
    await core.startGrammarRun(learnerId, third);
    const underWay = (await core.startGrammarRun(learnerId, second))!;
    await core.answerGrammarExercise(learnerId, underWay.runId, underWay.exercises[0].id, { kind: "choice", option: 0 });
    let run = (await core.startGrammarRun(learnerId, first))!;
    await answerAll(core, learnerId, run, ["is", "are", "am"]);
    run = (await core.startGrammarRun(learnerId, first))!;
    await answerAll(core, learnerId, run, ["is", "is", "is"]);

    expect((await core.grammarPath(learnerId))[0].lessons.map(({ status, best }) => ({ status, best }))).toEqual([
      { status: "completed", best: { right: 3, total: 3 } },
      { status: "in-progress", best: null },
      { status: "not-started", best: null },
    ]);
  });

  it("keeps the best score, not the latest, and shows another Learner's runs to no one", async () => {
    const { core, slug, learnerId, signUp } = await withLesson();
    for (const answers of [["is", "is", "is"], ["is", "are", "is"], ["am", "am", "am"]]) {
      await answerAll(core, learnerId, (await core.startGrammarRun(learnerId, slug))!, answers);
    }
    const other = (await core.ensureLearner(await signUp("other@example.com"))).id;

    expect((await core.grammarPath(learnerId))[0].lessons[0]).toMatchObject({
      status: "completed",
      best: { right: 2, total: 3 },
    });
    expect((await core.grammarPath(other))[0].lessons[0]).toMatchObject({ status: "not-started", best: null });
  });
});

describe("Grammar Runs on the path, done again", () => {
  it("shows a completed lesson under way again once a new run has an answer, keeping its best score", async () => {
    const { core, slug, learnerId } = await withLesson();
    await answerAll(core, learnerId, (await core.startGrammarRun(learnerId, slug))!, ["is", "are", "is"]);
    const again = (await core.startGrammarRun(learnerId, slug))!;
    await core.answerGrammarExercise(learnerId, again.runId, again.exercises[0].id, {
      kind: "choice",
      option: shownAt(again, 0, "am"),
    });

    expect((await core.grammarPath(learnerId))[0].lessons[0]).toMatchObject({
      status: "in-progress",
      best: { right: 2, total: 3 },
    });
  });
});

describe("Earning lá for a Grammar Run", () => {
  it("earns 2 lá for each exercise answered and 1 more for each right, once, when the run is completed", async () => {
    const { core, slug, learnerId } = await withLesson();
    const run = (await core.startGrammarRun(learnerId, slug))!;

    const results = await answerAll(core, learnerId, run, ["is", "are", "is"]);

    expect(results.map((result) => result!.completed?.xp ?? null)).toEqual([null, null, 8]);
    expect(await core.xp(learnerId)).toEqual({ today: 8, week: 8, total: 8 });
  });

  it("earns half, rounded down, for doing a completed lesson again", async () => {
    const { core, slug, learnerId } = await withLesson();
    await answerAll(core, learnerId, (await core.startGrammarRun(learnerId, slug))!, ["is", "are", "am"]);

    const again = await answerAll(core, learnerId, (await core.startGrammarRun(learnerId, slug))!, ["is", "are", "am"]);

    expect(again.at(-1)!.completed).toEqual({ right: 3, total: 3, xp: 4 });
    expect((await core.xp(learnerId)).total).toBe(9 + 4);
  });

  it("changes neither the Streak nor the Studied Days", async () => {
    const { core, slug, learnerId } = await withLesson();
    const before = await core.progress(learnerId);

    await answerAll(core, learnerId, (await core.startGrammarRun(learnerId, slug))!, ["is", "are", "am"]);

    expect(await core.progress(learnerId)).toEqual(before);
  });
});

type TestCore = Awaited<ReturnType<typeof withLesson>>["core"];

/** Answers every exercise of `run` with the option `texts[i]`, and tells how each went. */
async function answerAll(core: TestCore, learnerId: string, run: GrammarRunToDo, texts: string[]) {
  const results = [];
  for (const [i, text] of texts.entries()) {
    results.push(
      await core.answerGrammarExercise(learnerId, run.runId, run.exercises[i].id, {
        kind: "choice",
        option: shownAt(run, i, text),
      }),
    );
  }
  return results;
}
