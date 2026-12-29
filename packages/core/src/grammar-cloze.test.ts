import { describe, expect, it } from "vitest";
import { GrammarExerciseError, GrammarRunCancelledError, type GrammarExerciseInput } from ".";
import { createFakeWordAudio, createTestCore, fullBank } from "./testing";

const now = new Date("2026-12-28T08:00:00Z");

const LESSON = {
  title: "Quá khứ đơn",
  level: "A2",
  explanation: "Dùng cho việc đã xong.",
  examples: [{ english: "I **went** home.", vietnamese: "Tôi đã về nhà." }],
} as const;

const TEXT = "Yesterday Lan ___ (go) to the market. She ___ (not, buy) any fish.";

function cloze(prompt: string, gaps: string[][], explanation = "Kể việc đã xong nên dùng quá khứ đơn.") {
  return { kind: "cloze", prompt, gaps, explanation } as const;
}

/** A draft Grammar Lesson and its Operator. */
async function withDraft() {
  const test = await createTestCore({ now, wordAudio: createFakeWordAudio().wordAudio });
  const operator = await test.signInOperator();
  const { id, slug } = await operator.createGrammarLesson(LESSON);
  const save = (exercises: readonly GrammarExerciseInput[]) => operator.saveGrammarLesson(id, { ...LESSON, exercises });
  const saved = async () => (await operator.getGrammarLesson(id))!.exercises;
  return { ...test, operator, id, slug, save, saved };
}

describe("Writing a cloze Grammar Exercise", () => {
  it("saves the text with the answers accepted in each gap, tidied, blanks and repeats left out", async () => {
    const { save, saved } = await withDraft();

    await save([
      cloze("Yesterday Lan ___ (go)  to the market.\nShe ___ (not, buy) any fish. ", [
        [" went "],
        ["didn't buy", "", "did not  buy", "Didn't buy."],
      ]),
    ]);

    expect(await saved()).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "cloze",
        prompt: TEXT,
        gaps: [["went"], ["didn't buy", "did not buy"]],
        explanation: "Kể việc đã xong nên dùng quá khứ đơn.",
      },
    ]);
  });

  it("refuses a text with fewer than two gaps, not as many lists of answers as gaps, or a gap with no answer", async () => {
    const { save, saved } = await withDraft();

    await expect(
      save([
        cloze(TEXT, [["went"], ["didn't buy"]]),
        cloze("Lan ___ home.", [["went"]]),
        cloze(TEXT, [["went"]]),
        cloze(TEXT, [["went"], ["didn't buy"], ["ate"]]),
        cloze(TEXT, [["went"], [" ", "."]]),
        cloze("", []),
      ]),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 1, problem: "few-gaps" },
        { position: 2, problem: "gap-answers" },
        { position: 3, problem: "gap-answers" },
        { position: 4, problem: "no-answers" },
        { position: 5, problem: "no-answers" },
      ]),
    );
    expect(await saved()).toEqual([]);
  });

  it("refuses to publish while the text or its explanation is missing", async () => {
    const { operator, id, save } = await withDraft();
    await save([cloze("", [["went"], ["ate"]], ""), ...fullBank([])]);
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-exercise", position: 0, missing: ["prompt", "explanation"] }],
    });
  });
});

const MARKET = cloze(TEXT, [["went"], ["didn't buy"]]);

/**
 * A Learner whose second Grammar Run of a published lesson has `exercise`,
 * which `exerciseId` is. `first` is the run before.
 */
async function withClozeRun(exercise = MARKET) {
  const { core, operator, id, slug, save, saved, signUp } = await withDraft();
  await save([exercise, ...fullBank([])]);
  await operator.generateGrammarAudio(id);
  expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
  const start = async () => (await core.startGrammarRun(learnerId, slug))!;
  const first = await start();
  for (const { id } of first.exercises) await core.answerGrammarExercise(learnerId, first.runId, id, { kind: "gap", text: "right" });
  const run = await start();
  const shown = async () => (await start()).exercises.find(({ kind }) => kind === "cloze")!;
  const { id: exerciseId } = await shown();
  const answer = (texts: string[]) => core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "cloze", texts });
  /** Saves `change` over the cloze exercise, the rest of the bank left as it was. */
  const edit = async (change: Partial<typeof MARKET>) =>
    save((await saved()).map((old) => (old.kind === "cloze" ? { ...old, ...change } : old)));
  return { core, learnerId, first, run, exerciseId, shown, answer, edit, start };
}

describe("Answering a cloze Grammar Exercise", () => {
  it("comes from the second Grammar Run on, showing its text alone", async () => {
    const { first, run, shown } = await withClozeRun();

    expect(first.exercises.map(({ kind }) => kind)).not.toContain("cloze");
    expect(await shown()).toEqual({ id: expect.any(String), kind: "cloze", prompt: TEXT, answered: null });
    expect(JSON.stringify(run)).not.toMatch(/went|buy"/);
  });

  it("is right when every gap is, whatever the letter case, end punctuation and contractions", async () => {
    const { answer } = await withClozeRun();

    expect(await answer([" WENT ", "did not buy."])).toEqual({
      right: true,
      gaps: [
        { given: "WENT", right: true, answers: ["went"] },
        { given: "did not buy.", right: true, answers: ["didn't buy"] },
      ],
      explanation: "Kể việc đã xong nên dùng quá khứ đơn.",
      completed: null,
    });
  });

  it("is wrong when one gap is, telling which are right, and stays so when an answer is accepted later", async () => {
    const { answer, shown, edit } = await withClozeRun();

    const { completed, ...answered } = (await answer(["went", "didn't bought"]))!;

    expect(completed).toBeNull();
    expect(answered).toEqual({
      right: false,
      gaps: [
        { given: "went", right: true, answers: ["went"] },
        { given: "didn't bought", right: false, answers: ["didn't buy"] },
      ],
      explanation: "Kể việc đã xong nên dùng quá khứ đơn.",
    });
    expect((await shown()).answered).toEqual(answered);

    await edit({ gaps: [["went"], ["didn't buy", "didn't bought"]] });
    expect((await shown()).answered).toMatchObject({ right: false, gaps: [{ right: true }, { right: false }] });
  });

  it("takes no answer that leaves a gap blank, or that has not one text for each gap", async () => {
    const { core, learnerId, run, exerciseId, answer, shown } = await withClozeRun();

    await expect(answer(["went", " . "])).rejects.toThrow(/blank/);
    await expect(answer(["went"])).rejects.toThrow(/every gap/);
    await expect(answer(["went", "didn't buy", "ate"])).rejects.toThrow(/every gap/);
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "gap", text: "went" }),
    ).rejects.toThrow(/kind/);
    expect((await shown()).answered).toBeNull();
  });
});

describe("Editing a cloze Grammar Exercise in a Grammar Run under way", () => {
  it.each([
    ["other words around its gaps", { prompt: "Last week Lan ___ (go) to town. She ___ (not, buy) a hat." }],
    ["one more accepted answer", { gaps: [["went", "drove"], ["didn't buy"]] }],
    ["an answer written in full", { gaps: [["went"], ["did not buy"]] }],
  ])("keeps the run with %s", async (_, change) => {
    const { edit, run, start } = await withClozeRun();

    await edit(change);

    expect((await start()).runId).toBe(run.runId);
  });

  it.each([
    ["an answer no longer accepted in its gap", { gaps: [["went"], ["bought no"]] }],
    ["its answers in other gaps", { gaps: [["didn't buy"], ["went"]] }],
    ["one more gap", { prompt: `${TEXT} She ___ home.`, gaps: [["went"], ["didn't buy"], ["walked"]] }],
  ])("cancels the run with %s", async (_, change) => {
    const { edit, answer } = await withClozeRun();

    await edit(change);

    await expect(answer(["went", "didn't buy"])).rejects.toThrow(GrammarRunCancelledError);
  });
});
