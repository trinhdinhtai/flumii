import { describe, expect, it } from "vitest";
import type { GrammarExerciseInput, GrammarLevel, GrammarRunToDo } from ".";
import { createFakeWordAudio, createTestCore, fullBank, inOrderOf } from "./testing";

const now = new Date("2026-12-20T08:00:00Z");

const EXERCISES: GrammarExerciseInput[] = [
  { kind: "choice", prompt: "She ___ a teacher.", options: ["is", "am", "are", "be"], answer: 0, explanation: "Số ít dùng is." },
  { kind: "choice", prompt: "They ___ here.", options: ["is", "am", "are", "be"], answer: 2, explanation: "Số nhiều dùng are." },
];

/** An Operator, a Learner, and `publish` to add published Grammar Lessons. */
async function withPath() {
  const { wordAudio } = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio });
  const operator = await test.signInOperator();
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  const publish = async (title: string, level: GrammarLevel = "A1") => {
    const { id, slug } = await operator.createGrammarLesson({ title, level });
    await operator.saveGrammarLesson(id, {
      title,
      level,
      explanation: "Dùng để nói ai là gì.",
      examples: [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }],
      exercises: fullBank(EXERCISES),
    });
    await operator.generateGrammarAudio(id);
    expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
    return { id, slug };
  };
  const titles = async () =>
    (await test.core.grammarPath(learnerId)).map(({ level, lessons }) => [level, lessons.map((l) => l.title)]);
  return { ...test, operator, learnerId, publish, titles };
}

type TestCore = Awaited<ReturnType<typeof withPath>>["core"];

/** Answers EXERCISES in `run` with the options `texts`, and the rest wrong. */
async function answerAll(core: TestCore, learnerId: string, run: GrammarRunToDo, texts: string[]) {
  const ordered = inOrderOf(EXERCISES, run);
  for (const [i, { id }] of ordered.exercises.entries()) {
    await core.answerGrammarExercise(
      learnerId,
      run.runId,
      id,
      i < texts.length
        ? { kind: "choice", option: optionsOf(ordered, i).indexOf(texts[i]) }
        : { kind: "gap", text: "wrong" },
    );
  }
}

describe("Hiding a Grammar Lesson", () => {
  it("takes it off the path and stops it opening, until it is published again", async () => {
    const { core, operator, learnerId, publish, titles } = await withPath();
    await publish("Bài một");
    const { id, slug } = await publish("Bài hai");
    await publish("Bài ba");

    await operator.hideGrammarLesson(id);

    expect(await titles()).toEqual([["A1", ["Bài một", "Bài ba"]]]);
    expect(await core.grammarLesson(slug)).toBeNull();
    expect(await core.startGrammarRun(learnerId, slug)).toBeNull();
    expect((await operator.getGrammarLesson(id))!.state).toBe("hidden");

    expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });

    expect(await titles()).toEqual([["A1", ["Bài một", "Bài hai", "Bài ba"]]]);
    expect(await core.grammarLesson(slug)).not.toBeNull();
  });

  it("keeps a Learner's results, and shows them again once it is back", async () => {
    const { core, operator, learnerId, publish } = await withPath();
    const { id, slug } = await publish("Bài một");
    await answerAll(core, learnerId, (await core.startGrammarRun(learnerId, slug))!, ["is", "is"]);

    await operator.hideGrammarLesson(id);
    await operator.publishGrammarLesson(id);

    expect((await core.grammarPath(learnerId))[0].lessons[0]).toMatchObject({
      status: "practiced",
      best: { right: 1, total: 8 },
    });
  });

  it("stops a Grammar Run under way being answered while the lesson is hidden", async () => {
    const { core, operator, learnerId, publish } = await withPath();
    const { id, slug } = await publish("Bài một");
    const run = (await core.startGrammarRun(learnerId, slug))!;

    await operator.hideGrammarLesson(id);

    expect(
      await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "choice", option: 0 }),
    ).toBeNull();
  });

  it("only hides a published lesson", async () => {
    const { operator, publish } = await withPath();
    const { id: draft } = await operator.createGrammarLesson({ title: "Bản nháp", level: "A1" });
    const { id: hidden } = await publish("Bài một");
    await operator.hideGrammarLesson(hidden);

    await expect(operator.hideGrammarLesson(draft)).rejects.toThrow();
    await expect(operator.hideGrammarLesson(hidden)).rejects.toThrow();
  });
});

describe("Ordering Grammar Lessons", () => {
  it("moves a lesson up or down within its level, and the path follows", async () => {
    const { operator, publish, titles } = await withPath();
    await publish("Bài một");
    const { id } = await publish("Bài hai");
    await publish("Bài ba");
    await publish("Bài B1", "B1");

    await operator.moveGrammarLesson(id, "up");
    expect(await titles()).toEqual([
      ["A1", ["Bài hai", "Bài một", "Bài ba"]],
      ["B1", ["Bài B1"]],
    ]);

    await operator.moveGrammarLesson(id, "down");
    await operator.moveGrammarLesson(id, "down");
    expect(await titles()).toEqual([
      ["A1", ["Bài một", "Bài ba", "Bài hai"]],
      ["B1", ["Bài B1"]],
    ]);
  });

  it("does nothing at either end of a level, never crossing into another", async () => {
    const { operator, publish, titles } = await withPath();
    const { id: first } = await publish("Bài một");
    const { id: last } = await publish("Bài hai");
    await publish("Bài A2", "A2");

    await operator.moveGrammarLesson(first, "up");
    await operator.moveGrammarLesson(last, "down");

    expect(await titles()).toEqual([
      ["A1", ["Bài một", "Bài hai"]],
      ["A2", ["Bài A2"]],
    ]);
  });

  it("orders drafts and hidden lessons with the rest, so each comes back where it was", async () => {
    const { operator, publish, titles } = await withPath();
    await publish("Bài một");
    const { id: hidden } = await publish("Bài hai");
    const { id: third } = await publish("Bài ba");
    await operator.hideGrammarLesson(hidden);

    // Past the hidden lesson, which an Operator still sees in the list.
    await operator.moveGrammarLesson(third, "up");
    expect((await operator.listGrammarLessons()).map((l) => l.title)).toEqual(["Bài một", "Bài ba", "Bài hai"]);
    expect(await titles()).toEqual([["A1", ["Bài một", "Bài ba"]]]);

    await operator.publishGrammarLesson(hidden);
    expect(await titles()).toEqual([["A1", ["Bài một", "Bài ba", "Bài hai"]]]);
  });
});

/** The options of the multiple choice exercise `number` (from 0) of `run`, as it shows them. */
function optionsOf(run: GrammarRunToDo, number: number): string[] {
  const exercise = run.exercises[number];
  if (exercise.kind !== "choice") throw new Error(`Exercise ${number} is not multiple choice`);
  return exercise.options;
}
