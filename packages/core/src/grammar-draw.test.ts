import { describe, expect, it } from "vitest";
import type { GrammarExerciseInput, GrammarRunToDo } from ".";
import { drawExercises } from "./grammar-draw";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-28T08:00:00Z");
const MINUTE = 60_000;

/** The kinds a first run may have, and those only later ones do. */
const KINDS = ["choice", "gap", "order"] as const;
const LATER_KINDS = ["correction", "rewrite"] as const;
type Kind = (typeof KINDS | typeof LATER_KINDS)[number];
type Difficulty = 1 | 2 | 3;

/** `count` exercises of `difficulty`, their kinds taken in turn. */
function some(count: number, difficulty: Difficulty, kinds: readonly Kind[] = KINDS): GrammarExerciseInput[] {
  return Array.from({ length: count }, (_, i): GrammarExerciseInput => {
    const kind = kinds[i % kinds.length];
    const shared = { prompt: `${difficulty}-${i} ___.`, explanation: "Lời giải thích.", difficulty };
    if (kind === "choice") return { ...shared, kind, options: ["a", "b", "c", "d"], answer: 0 };
    if (kind === "gap" || kind === "correction") return { ...shared, kind, answers: ["accepted"] };
    if (kind === "rewrite") return { ...shared, kind, instruction: "Dùng not.", answers: ["accepted"] };
    return { ...shared, kind, pieces: ["x", "y", "z"], end: ".", orders: [["x", "y", "z"]] };
  });
}

/** A Learner of a published Grammar Lesson with the bank `exercises`. */
async function withBank(exercises: GrammarExerciseInput[]) {
  const { core, clock, signInOperator, signUp } = await createTestCore({ now, wordAudio: createFakeWordAudio().wordAudio });
  const operator = await signInOperator();
  const lesson = { title: "To be", level: "A1" } as const;
  const { id, slug } = await operator.createGrammarLesson(lesson);
  const examples = [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }];
  await operator.saveGrammarLesson(id, { ...lesson, explanation: "Giải thích.", examples, exercises });
  await operator.generateGrammarAudio(id);
  expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
  const saved = new Map((await operator.getGrammarLesson(id))!.exercises.map((exercise) => [exercise.id, exercise]));

  const start = async () => (await core.startGrammarRun(learnerId, slug))!;
  /** Begins a run, completes it a minute later, and gives the exercises it had. */
  const complete = async () => {
    const run = await start();
    clock.set(new Date(clock.now().getTime() + MINUTE));
    for (const exercise of run.exercises) {
      await core.answerGrammarExercise(learnerId, run.runId, exercise.id, anyAnswer(exercise));
    }
    return run.exercises.map((exercise) => saved.get(exercise.id)!);
  };
  return { start, complete };
}

function anyAnswer({ kind }: GrammarRunToDo["exercises"][number]) {
  if (kind === "choice") return { kind, option: 0 };
  if (kind === "cloze") return { kind, texts: ["any", "any"] };
  if (kind === "judge") return { kind, judged: true } as const;
  if (kind === "matching") return { kind, matches: [0, 1, 2] };
  if (kind !== "order") return { kind, text: "any" };
  return { kind, pieces: [0, 1, 2] };
}

const difficulties = (run: { difficulty: number }[]) => run.map(({ difficulty }) => difficulty);
const ids = (run: { id: string }[]) => run.map(({ id }) => id);

describe("Drawing a Grammar Run from the bank", () => {
  it("draws an easy first run, then harder ones of exercises not met yet, then those met longest ago", async () => {
    const { complete } = await withBank([...some(30, 1), ...some(30, 2), ...some(10, 3)]);

    const runs = [];
    for (let i = 0; i < 5; i++) runs.push(await complete());

    expect(runs.map(difficulties)).toEqual([
      [1, 1, 1, 1, 2, 2, 2, 2],
      ...Array(4).fill([1, 1, 2, 2, 2, 3, 3, 3]),
    ]);
    // Three kinds cannot make 8 with 2 of each, so they are as even as can be.
    for (const run of runs) {
      for (const kind of KINDS) expect(run.filter((exercise) => exercise.kind === kind).length).toBeLessThanOrEqual(3);
    }
    expect(new Set(runs.slice(0, 4).flatMap(ids)).size).toBe(32);
    // One hard exercise was left: the other two are of the second run, which had the first hard ones.
    const before = runs.slice(0, 4).map((run) => new Set(ids(run)));
    const hard = ids(runs[4].slice(5)).map((id) => before.findIndex((run) => run.has(id)));
    expect(hard.sort()).toEqual([-1, 1, 1]);
  });

  it.each(LATER_KINDS)("has %s exercises from the second run on only, their answers not sent", async (kind) => {
    const { start, complete } = await withBank([...some(8, 1), ...some(8, 2), ...some(4, 1, [kind]), ...some(4, 2, [kind])]);

    const first = await complete();
    const later = await start();

    expect(first).toHaveLength(8);
    expect(first.map((exercise) => exercise.kind)).not.toContain(kind);
    expect(later.exercises.map((exercise) => exercise.kind)).toContain(kind);
    expect(JSON.stringify(later)).not.toMatch(/accepted|"(answer|answers|explanation)":/);
  });

  it("goes on with the same exercises in the same order, shuffled the same, until the run is completed", async () => {
    const { start } = await withBank([...some(15, 1), ...some(15, 2)]);

    const run = await start();

    expect(run.exercises).toHaveLength(8);
    expect(await start()).toEqual(run);
  });

  it("sends no answer or explanation of an exercise not answered", async () => {
    const { start } = await withBank([...some(15, 1), ...some(15, 2)]);

    const sent = JSON.stringify(await start());

    expect(sent).not.toContain("accepted");
    expect(sent).not.toContain("Lời giải thích.");
    expect(sent).not.toMatch(/"(answer|answers|orders|explanation|difficulty)":/);
  });

  it("repeats as few of the previous run's exercises as a small bank allows", async () => {
    const { complete } = await withBank([...some(5, 1), ...some(5, 2)]);

    const [first, second] = [await complete(), await complete()];

    expect(difficulties(first)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
    expect(new Set(ids(second)).size).toBe(8);
    expect(ids(second).filter((id) => !ids(first).includes(id))).toHaveLength(2);
  });

  it("goes over the limit of a kind before it repeats the previous run's exercises", async () => {
    const { complete } = await withBank([...some(9, 1, ["gap"]), ...some(9, 2, ["gap"])]);

    const [first, second] = [await complete(), await complete()];

    expect(ids(second).filter((id) => ids(first).includes(id))).toEqual([]);
  });

  it("fills in for a difficulty that runs short, but never with a hard exercise in the first run", async () => {
    const { complete } = await withBank([...some(8, 1), ...some(12, 3)]);

    expect(difficulties(await complete())).toEqual(Array(8).fill(1));
    const later = difficulties(await complete());
    expect(later).toHaveLength(8);
    expect(later).toContain(3);
  });

  // Told of the function itself: exercises have too few kinds yet for a run to keep to it.
  it("draws at most two of a kind when there are kinds enough, even when one kind has all the easiest", () => {
    const bank = ["a", "b", "c", "d", "e"].flatMap((kind, k) =>
      Array.from({ length: 6 }, (_, i) => ({
        id: `${kind}${i}`,
        kind,
        difficulty: (k === 0 ? 1 : i % 2 ? 2 : 3) as Difficulty,
      })),
    );

    for (let i = 0; i < 20; i++) {
      const run = drawExercises(bank, { first: false, metAt: new Map(), previous: new Set() }, Math.random);
      expect(difficulties(run)).toEqual([1, 1, 2, 2, 2, 3, 3, 3]);
      for (const { kind } of run) expect(run.filter((exercise) => exercise.kind === kind).length).toBeLessThanOrEqual(2);
    }
  });
});
