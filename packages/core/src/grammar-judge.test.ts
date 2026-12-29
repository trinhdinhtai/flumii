import { describe, expect, it } from "vitest";
import {
  GrammarExerciseError,
  GrammarRunCancelledError,
  type GrammarAnswer,
  type GrammarExerciseInput,
  type GrammarJudgeInput,
} from ".";
import { createFakeWordAudio, createTestCore, fullBank } from "./testing";

const now = new Date("2026-12-29T08:00:00Z");

const LESSON = {
  title: "Động từ to be",
  level: "A1",
  explanation: "Dùng trước tính từ.",
  examples: [{ english: "I **am** tired.", vietnamese: "Tôi mệt." }],
} as const;

const EXPLANATION = "Trước tính từ cần có to be.";
const RIGHT = { kind: "judge", prompt: "They are late.", correct: true, corrections: [], explanation: EXPLANATION } as const;
const WRONG = {
  kind: "judge",
  prompt: "She very tall.",
  correct: false,
  corrections: ["She is very tall."],
  explanation: EXPLANATION,
} as const;

/** A draft Grammar Lesson and its Operator. */
async function withDraft() {
  const test = await createTestCore({ now, wordAudio: createFakeWordAudio().wordAudio });
  const operator = await test.signInOperator();
  const { id, slug } = await operator.createGrammarLesson(LESSON);
  const save = (exercises: readonly GrammarExerciseInput[]) => operator.saveGrammarLesson(id, { ...LESSON, exercises });
  const saved = async () => (await operator.getGrammarLesson(id))!.exercises;
  return { ...test, operator, id, slug, save, saved };
}

describe("Writing a right-or-wrong Grammar Exercise", () => {
  it("saves a right sentence without corrections, and a wrong one with those accepted, tidied", async () => {
    const { save, saved } = await withDraft();

    await save([
      { ...RIGHT, prompt: " They are  late. ", corrections: ["They're not late."] },
      { ...WRONG, corrections: [" She is  very tall. ", "", "she's very tall", "She is so tall."] },
    ]);

    const shared = { id: expect.any(String), difficulty: 1, point: null };
    expect(await saved()).toEqual([
      { ...shared, ...RIGHT, position: 0 },
      { ...shared, ...WRONG, position: 1, corrections: ["She is very tall.", "she's very tall", "She is so tall."] },
    ]);
  });

  it("refuses a wrong sentence with no correction, or that would itself be graded a right correction", async () => {
    const { save, saved } = await withDraft();

    await expect(
      save([RIGHT, WRONG, { ...WRONG, corrections: [" ", "."] }, { ...WRONG, corrections: ["she very tall"] }]),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 2, problem: "no-corrections" },
        { position: 3, problem: "prompt-accepted" },
      ]),
    );
    expect(await saved()).toEqual([]);
  });

  it("counts toward the exercises a first Grammar Run needs", async () => {
    const { operator, id, save } = await withDraft();
    await save(Array.from({ length: 8 }, (_, i) => ({ ...RIGHT, prompt: `They are ${i}.` })));
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  });
});

/** A Learner whose first Grammar Run of a published lesson has `exercise`, which `exerciseId` is. */
async function withJudgeRun(exercise: typeof RIGHT | typeof WRONG) {
  const { core, operator, id, slug, save, saved, signUp } = await withDraft();
  await save([exercise, ...fullBank([exercise])]);
  await operator.generateGrammarAudio(id);
  expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
  const start = async () => (await core.startGrammarRun(learnerId, slug))!;
  const run = await start();
  const shown = async () => (await start()).exercises.find(({ kind }) => kind === "judge")!;
  const { id: exerciseId } = await shown();
  const answer = (given: GrammarAnswer) => core.answerGrammarExercise(learnerId, run.runId, exerciseId, given);
  /** Saves `change` over the right-or-wrong exercise, the rest of the bank left as it was. */
  const edit = async (change: Partial<GrammarJudgeInput>) =>
    save((await saved()).map((old) => (old.kind === "judge" ? { ...old, ...change } : old)));
  return { run, shown, answer, edit, start };
}

const judgedCorrect = { kind: "judge", judged: true } as const;
const corrected = (text: string) => ({ kind: "judge", judged: false, text }) as const;

describe("Answering a right-or-wrong Grammar Exercise", () => {
  it.each([RIGHT, WRONG])("may be in a first Grammar Run, showing its sentence alone: $prompt", async (exercise) => {
    const { run, shown } = await withJudgeRun(exercise);

    expect(await shown()).toEqual({ id: expect.any(String), kind: "judge", prompt: exercise.prompt, answered: null });
    expect(JSON.stringify(run)).not.toMatch(/"correct|She is very tall|to be/);
  });

  it("is right when a correct sentence is judged correct", async () => {
    const { answer, shown } = await withJudgeRun(RIGHT);

    const { completed, ...answered } = (await answer(judgedCorrect))!;

    expect(completed).toBeNull();
    expect(answered).toEqual({
      judged: true,
      given: null,
      right: true,
      correct: true,
      corrections: [],
      explanation: EXPLANATION,
    });
    expect((await shown()).answered).toEqual(answered);
  });

  it("is wrong when a correct sentence is judged wrong, even with the same sentence as the correction", async () => {
    const { answer } = await withJudgeRun(RIGHT);

    expect(await answer(corrected("They are late."))).toMatchObject({
      judged: false,
      given: "They are late.",
      right: false,
      correct: true,
    });
  });

  it("is wrong when a wrong sentence is judged correct", async () => {
    const { answer } = await withJudgeRun(WRONG);

    expect(await answer(judgedCorrect)).toMatchObject({
      judged: true,
      given: null,
      right: false,
      correct: false,
      corrections: ["She is very tall."],
    });
  });

  it("is right when a wrong sentence is judged wrong and corrected, whatever the letter case, end punctuation and contractions", async () => {
    const { answer } = await withJudgeRun(WRONG);

    expect(await answer(corrected(" she's  very tall "))).toMatchObject({
      judged: false,
      given: "she's very tall",
      right: true,
      correct: false,
    });
  });

  it("is wrong when a wrong sentence is judged wrong but not corrected, telling both, and stays so when that is accepted later", async () => {
    const { answer, shown, edit } = await withJudgeRun(WRONG);

    const { completed, ...answered } = (await answer(corrected("She are very tall.")))!;

    expect(completed).toBeNull();
    expect(answered).toEqual({
      judged: false,
      given: "She are very tall.",
      right: false,
      correct: false,
      corrections: ["She is very tall."],
      explanation: EXPLANATION,
    });
    await edit({ corrections: ["She is very tall.", "She are very tall."] });
    expect((await shown()).answered).toMatchObject({ judged: false, right: false });
  });

  it("takes no blank correction, and no answer of another kind", async () => {
    const { answer, shown } = await withJudgeRun(WRONG);

    await expect(answer(corrected(" . "))).rejects.toThrow(/blank/);
    await expect(answer({ kind: "correction", text: "She is very tall." })).rejects.toThrow(/kind/);
    expect((await shown()).answered).toBeNull();
  });
});

describe("Editing a right-or-wrong Grammar Exercise in a Grammar Run under way", () => {
  it.each([
    ["one more accepted correction", { corrections: ["She is very tall.", "She is so tall."] }],
    ["another explanation", { explanation: "Thiếu is." }],
  ])("keeps the run with %s", async (_, change) => {
    const { edit, run, start } = await withJudgeRun(WRONG);

    await edit(change);

    expect((await start()).runId).toBe(run.runId);
  });

  it.each([
    ["a correction no longer accepted", { corrections: ["She is so tall."] }],
    ["its sentence now correct", { prompt: "She is tall.", correct: true }],
  ])("cancels the run with %s", async (_, change) => {
    const { edit, answer } = await withJudgeRun(WRONG);

    await edit(change);

    await expect(answer(judgedCorrect)).rejects.toThrow(GrammarRunCancelledError);
  });

  it("cancels the run when its correct sentence becomes a wrong one", async () => {
    const { edit, answer } = await withJudgeRun(RIGHT);

    await edit({ prompt: "They is late.", correct: false, corrections: ["They are late."] });

    await expect(answer(judgedCorrect)).rejects.toThrow(GrammarRunCancelledError);
  });
});
