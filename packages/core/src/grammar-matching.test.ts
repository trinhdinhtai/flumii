import { describe, expect, it } from "vitest";
import { GrammarExerciseError, GrammarRunCancelledError, type GrammarExerciseInput } from ".";
import { createFakeWordAudio, createTestCore, fullBank } from "./testing";

const now = new Date("2026-12-28T08:00:00Z");

const LESSON = {
  title: "Câu điều kiện loại 1",
  level: "B1",
  explanation: "Dùng cho việc có thể xảy ra.",
  examples: [{ english: "If it **rains**, we will stay.", vietnamese: "Nếu mưa, chúng tôi sẽ ở lại." }],
} as const;

const PROMPT = "Ghép hai vế thành câu đúng.";
const PAIRS = [
  { left: "If it rains,", right: "we will stay home." },
  { left: "If you heat ice,", right: "it melts." },
  { left: "If I were you,", right: "I would go." },
];

function matching(pairs: { left: string; right: string }[], prompt = PROMPT, explanation = "Mỗi loại một cách chia.") {
  return { kind: "matching", prompt, pairs, explanation } as const;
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

describe("Writing a matching Grammar Exercise", () => {
  it("saves its pairs of halves, tidied, blank pairs left out", async () => {
    const { save, saved } = await withDraft();

    await save([matching([{ left: " If it  rains, ", right: "we will stay\nhome." }, { left: " ", right: "" }, ...PAIRS.slice(1)])]);

    expect(await saved()).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "matching",
        prompt: PROMPT,
        pairs: PAIRS,
        explanation: "Mỗi loại một cách chia.",
      },
    ]);
  });

  it("refuses fewer than three pairs, a pair with half missing, or two halves on one side alike", async () => {
    const { save, saved } = await withDraft();
    const [rain, ice, you] = PAIRS;

    await expect(
      save([
        matching(PAIRS),
        matching([rain, ice]),
        matching([rain, ice, { left: "", right: "" }]),
        matching([rain, ice, { left: "If I were you,", right: " " }]),
        matching([rain, ice, { left: you.left, right: "It melts" }]),
        matching([rain, ice, { left: you.left, right: "we'll stay home" }]),
        matching([rain, ice, { left: "if it rains", right: you.right }]),
      ]),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 1, problem: "few-pairs" },
        { position: 2, problem: "few-pairs" },
        { position: 3, problem: "half-pair" },
        { position: 4, problem: "same-rights" },
        { position: 5, problem: "same-rights" },
        { position: 6, problem: "same-lefts" },
      ]),
    );
    expect(await saved()).toEqual([]);
  });
});

/** A Learner whose first Grammar Run of a published lesson has the matching exercise of PAIRS. */
async function withMatchingRun() {
  const { core, operator, id, slug, save, saved, signUp } = await withDraft();
  await save(fullBank([matching(PAIRS)]));
  await operator.generateGrammarAudio(id);
  expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  const newLearner = async (email: string) => {
    const learnerId = (await core.ensureLearner(await signUp(email))).id;
    const start = async () => (await core.startGrammarRun(learnerId, slug))!;
    const shown = async () => {
      const exercise = (await start()).exercises.find(({ kind }) => kind === "matching");
      if (exercise?.kind !== "matching") throw new Error("No matching exercise in the run");
      return exercise;
    };
    return { learnerId, start, shown };
  };
  const { learnerId, start, shown } = await newLearner("learner@example.com");
  const run = await start();
  const { id: exerciseId, rights } = await shown();
  const send = (matches: number[]) => core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "matching", matches });
  /** Answers with the right halves `texts`, one for each left half in order. */
  const answer = (texts: string[]) => send(texts.map((text) => rights.indexOf(text)));
  /** Saves `pairs` over those of the exercise, the rest of the bank left as it was. */
  const edit = async (pairs: { left: string; right: string }[]) =>
    save((await saved()).map((old) => (old.kind === "matching" ? { ...old, pairs } : old)));
  return { core, learnerId, run, exerciseId, start, shown, send, answer, edit, newLearner };
}

const [STAY, MELTS, GO] = PAIRS.map(({ right }) => right);

describe("Answering a matching Grammar Exercise", () => {
  it("may come in the first Grammar Run, its halves shown with nothing telling which go together", async () => {
    const { shown } = await withMatchingRun();

    const { rights, ...rest } = await shown();

    expect(rest).toEqual({
      id: expect.any(String),
      kind: "matching",
      prompt: PROMPT,
      lefts: ["If it rains,", "If you heat ice,", "If I were you,"],
      answered: null,
    });
    expect(rights.toSorted()).toEqual([GO, MELTS, STAY]);
  });

  it("never shows the right halves in the right order, and keeps their order when the run is picked up again", async () => {
    const { newLearner } = await withMatchingRun();
    const orders = new Set<string>();

    for (let i = 0; i < 30; i++) {
      const { shown } = await newLearner(`learner-${i}@example.com`);
      const { rights } = await shown();
      expect(rights).not.toEqual([STAY, MELTS, GO]);
      expect((await shown()).rights).toEqual(rights);
      orders.add(rights.join());
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it("is right when every half is matched right", async () => {
    const { answer, shown } = await withMatchingRun();

    const { completed, ...answered } = (await answer([STAY, MELTS, GO]))!;

    expect(completed).toBeNull();
    expect(answered).toEqual({
      right: true,
      pairs: [
        { left: "If it rains,", given: STAY, right: true, answer: STAY },
        { left: "If you heat ice,", given: MELTS, right: true, answer: MELTS },
        { left: "If I were you,", given: GO, right: true, answer: GO },
      ],
      explanation: "Mỗi loại một cách chia.",
    });
    expect((await shown()).answered).toEqual(answered);
  });

  it("is wrong when a pair is, telling how each pair went and the right one", async () => {
    const { answer, shown } = await withMatchingRun();

    const { completed, ...answered } = (await answer([STAY, GO, MELTS]))!;

    expect(completed).toBeNull();
    expect(answered).toMatchObject({
      right: false,
      pairs: [
        { left: "If it rains,", given: STAY, right: true, answer: STAY },
        { left: "If you heat ice,", given: GO, right: false, answer: MELTS },
        { left: "If I were you,", given: MELTS, right: false, answer: GO },
      ],
    });
    expect((await shown()).answered).toEqual(answered);
  });

  it("takes no answer that leaves a half unmatched, or matches one twice or one there is not", async () => {
    const { core, learnerId, run, exerciseId, send, shown } = await withMatchingRun();

    for (const matches of [[0, 1], [0, 1, 1], [0, 1, 3], [0, 1, -1], [0, 1, 1.5], [0, 1, 2, 0]]) {
      await expect(send(matches)).rejects.toThrow(/once each/);
    }
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, exerciseId, { kind: "order", pieces: [0, 1, 2] }),
    ).rejects.toThrow(/kind/);
    expect((await shown()).answered).toBeNull();
  });
});

describe("Editing a matching Grammar Exercise in a Grammar Run under way", () => {
  const [rain, ice, you] = PAIRS;

  it.each([
    ["a left half worded otherwise", [{ ...rain, left: "If it rains tomorrow," }, ice, you]],
    ["a right half with a contraction", [{ ...rain, right: "we'll stay home." }, ice, you]],
  ])("keeps the run with %s", async (_, pairs) => {
    const { edit, run, start } = await withMatchingRun();

    await edit(pairs);

    expect((await start()).runId).toBe(run.runId);
  });

  it.each([
    ["another right half", [{ ...rain, right: "we would stay home." }, ice, you]],
    ["its left halves swapped", [{ ...rain, left: ice.left }, { ...ice, left: rain.left }, you]],
    ["one more pair", [...PAIRS, { left: "If I had known,", right: "I would have come." }]],
  ])("cancels the run with %s", async (_, pairs) => {
    const { edit, answer } = await withMatchingRun();

    await edit(pairs);

    await expect(answer([STAY, MELTS, GO])).rejects.toThrow(GrammarRunCancelledError);
  });
});
