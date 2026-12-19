import { describe, expect, it } from "vitest";
import { GrammarExerciseAnsweredError, type GrammarExerciseInput, type GrammarRunToDo } from ".";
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
  return run.exercises[number].options.indexOf(text);
}

describe("Doing a Grammar Lesson's exercises", () => {
  it("begins a Grammar Run showing each exercise with its four options, none answered", async () => {
    const { core, slug, learnerId } = await withLesson();

    const run = await core.startGrammarRun(learnerId, slug);

    expect((await core.grammarLesson(slug))!.exerciseCount).toBe(3);
    expect(run!.exercises.map(({ prompt, options, answered }) => ({ prompt, options: [...options].sort(), answered }))).toEqual([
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
      orders.add((await core.startGrammarRun(learnerId, slug))!.exercises[0].options.join());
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
    expect(picked.exercises.map(({ options }) => options)).toEqual(begun.exercises.map(({ options }) => options));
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

    expect(results.map((result) => result!.completed)).toEqual([null, null, { right: 1, total: 3 }]);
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
    ).rejects.toThrow(/No Grammar Run/);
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

type TestCore =Awaited<ReturnType<typeof withLesson>>["core"];

/** Answers every exercise of `run` with the option `texts[i]`. */
async function answerAll(core: TestCore, learnerId: string, run: GrammarRunToDo, texts: string[]) {
  for (const [i, text] of texts.entries()) {
    await core.answerGrammarExercise(learnerId, run.runId, run.exercises[i].id, {
      kind: "choice",
      option: shownAt(run, i, text),
    });
  }
}
