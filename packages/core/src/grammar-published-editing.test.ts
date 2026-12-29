import { describe, expect, it } from "vitest";
import {
  GrammarExampleAudioError,
  GrammarLessonIncompleteError,
  GrammarRunCancelledError,
  type Accent,
  type GrammarAnswer,
  type GrammarExercise,
  type GrammarExerciseInput,
  type GrammarLessonInput,
  type GrammarRunToDo,
} from ".";
import { createFakeWordAudio, createTestCore, fullBank, inOrderOf } from "./testing";

const now = new Date("2026-12-20T08:00:00Z");

function choice(prompt: string, options: string[], answer: number, explanation = "Vì vậy."): GrammarExerciseInput {
  return { kind: "choice", prompt, options, answer, explanation };
}

function gap(prompt: string, answers: string[], explanation = "Vì vậy."): GrammarExerciseInput {
  return { kind: "gap", prompt, answers, explanation };
}

function order(pieces: string[], orders: string[][], explanation = "Vì vậy."): GrammarExerciseInput {
  return { kind: "order", prompt: "Xếp lại câu.", pieces, end: ".", orders, explanation };
}

const EXERCISES: GrammarExerciseInput[] = [
  choice("She ___ a teacher.", ["is", "am", "are", "be"], 0),
  gap("She ___ like coffee.", ["doesn't"]),
  order(["I", "went", "to school"], [["I", "went", "to school"]]),
];

const LESSON: GrammarLessonInput = {
  title: "Động từ to be",
  level: "A1",
  explanation: "Dùng để nói ai là gì.",
  examples: [{ english: "I **am** here.", vietnamese: "Tôi ở đây." }],
  exercises: EXERCISES,
};

/**
 * A published Grammar Lesson with `exercises` in a bank as large as a run,
 * and a Learner who answered its first exercise right, with the run left
 * unfinished. The run's exercises are in the order of `exercises`, the rest after them.
 */
async function withRunUnderWay({
  fail,
  exercises = EXERCISES,
}: { fail?: (text: string, accent: Accent) => boolean; exercises?: GrammarExerciseInput[] } = {}) {
  const lesson = { ...LESSON, exercises: fullBank(exercises) };
  // Audio fails only once the lesson is published, as `fail` says.
  let published = false;
  const { wordAudio, heard } = createFakeWordAudio({ fail: (text, accent) => published && !!fail?.(text, accent) });
  const test = await createTestCore({ now, wordAudio });
  const operator = await test.signInOperator();
  const { id, slug } = await operator.createGrammarLesson(lesson);
  await operator.saveGrammarLesson(id, lesson);
  await operator.generateGrammarAudio(id);
  await operator.publishGrammarLesson(id);
  published = true;
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  const run = inOrderOf(exercises, (await test.core.startGrammarRun(learnerId, slug))!);
  await test.core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, {
    kind: "choice",
    option: optionsOf(run).indexOf("is"),
  });
  /** The lesson's exercises as saved now, each with its id. */
  const saved = async () => (await operator.getGrammarLesson(id))!.exercises;
  /** Saves `change` over the lesson, the rest left as it was. */
  const save = async (change: Partial<GrammarLessonInput>) =>
    operator.saveGrammarLesson(id, { ...lesson, exercises: await saved(), ...change });
  /** Saves what `change` makes of the lesson's exercises, the rest left as it was. */
  const edit = async (change: (exercises: GrammarExercise[]) => GrammarExerciseInput[]) =>
    save({ exercises: change(await saved()) });
  /** Whether the Learner's run is still the one under way. */
  const kept = async () => (await test.core.startGrammarRun(learnerId, slug))!.runId === run.runId;
  /** Answers the rest of the run, only its word order exercise right, and gives how it went. */
  const finish = async () => {
    let completed;
    for (const exercise of run.exercises.slice(1)) {
      const answer: GrammarAnswer =
        exercise.kind === "order"
          ? { kind: "order", pieces: ["I", "went", "to school"].map((piece) => exercise.pieces.indexOf(piece)) }
          : { kind: "gap", text: "wrong" };
      ({ completed } = (await test.core.answerGrammarExercise(learnerId, run.runId, exercise.id, answer))!);
    }
    return completed;
  };
  return { ...test, operator, id, slug, learnerId, run, saved, save, edit, kept, finish, heard };
}

function optionsOf(run: GrammarRunToDo): string[] {
  const exercise = run.exercises[0];
  if (exercise.kind !== "choice") throw new Error("The first exercise is not multiple choice");
  return exercise.options;
}

describe("Editing a published Grammar Lesson", () => {
  it("saves new text and keeps the Learner's run under way, answers and all", async () => {
    const { core, slug, learnerId, run, saved, save, operator, id } = await withRunUnderWay();
    const [first, second, third, ...rest] = await saved();

    await save({
      explanation: "Động từ to be nói ai là gì.",
      exercises: [
        { id: first.id, ...choice("She ___ my teacher.", ["is", "am", "are", "was"], 0, "Chủ ngữ số ít dùng is.") },
        { id: second.id, ...gap("He ___ like tea.", ["doesn't"], "Phủ định ngôi thứ ba.") },
        {
          id: third.id,
          kind: "order",
          prompt: "Xếp lại câu.",
          pieces: ["I", "went", "to school"],
          end: "!",
          orders: [["I", "went", "to school"]],
          explanation: "Vì vậy.",
        },
        ...rest,
      ],
    });

    const reworded = [{ prompt: "She ___ my teacher." }, { prompt: "He ___ like tea." }, { prompt: "Xếp lại câu." }];
    const picked = inOrderOf(reworded, (await core.startGrammarRun(learnerId, slug))!);
    expect(picked.runId).toBe(run.runId);
    expect(picked.exercises.slice(0, 3)).toMatchObject(reworded);
    expect(picked.exercises[0].answered).toMatchObject({ right: true, explanation: "Chủ ngữ số ít dùng is." });
    expect((await operator.getGrammarLesson(id))!.state).toBe("published");
  });

  it("changes the Grammar Points it teaches and keeps the Learner's run under way", async () => {
    const { saved, save, kept, operator, id } = await withRunUnderWay();
    const points = async () => (await operator.getGrammarLesson(id))!.points;

    await save({ points: ["to-be", "personal-pronouns", "to-be"] });
    expect(await points()).toEqual(["to-be", "personal-pronouns"]);
    // Its exercises are about the first point, which it may then not stop teaching.
    const about = (point: string | null) => saved().then((all) => all.map((exercise) => ({ ...exercise, point })));
    await save({ points: ["personal-pronouns"], exercises: await about("personal-pronouns") });
    expect(await points()).toEqual(["personal-pronouns"]);
    await save({ points: [], exercises: await about(null) });
    expect(await points()).toEqual([]);

    expect(await kept()).toBe(true);
  });

  it("keeps the id of every exercise left when others are added, removed or moved", async () => {
    const { saved, edit } = await withRunUnderWay();
    const [first, second, third, ...rest] = await saved();

    await edit(() => [third, gap("They ___ here.", ["are"]), first, ...rest]);

    const after = (await saved()).slice(0, 3);
    expect(after.map(({ id, position }) => [id, position])).toEqual([
      [third.id, 0],
      [expect.any(String), 1],
      [first.id, 2],
    ]);
    expect([first.id, second.id, third.id]).not.toContain(after[1].id);
    expect(after[2]).toEqual({ ...first, position: 2 });
  });

  it("takes an exercise whose id the lesson does not have, or has given already, as a new one", async () => {
    const { operator, saved, edit } = await withRunUnderWay();
    const { id: otherId } = await operator.createGrammarLesson({ title: "Bài khác", level: "A1" });
    await operator.saveGrammarLesson(otherId, { ...LESSON, title: "Bài khác" });
    const others = (await operator.getGrammarLesson(otherId))!.exercises;
    const [first, ...rest] = await saved();

    await edit(() => [first, first, others[0], { ...others[1], id: "không phải id" }, ...rest]);

    const ids = (await saved()).slice(0, 4).map(({ id }) => id);
    expect(ids[0]).toBe(first.id);
    expect(new Set([...ids, ...others.map(({ id }) => id)]).size).toBe(4 + others.length);
    expect((await operator.getGrammarLesson(otherId))!.exercises).toEqual(others);
  });

  it("keeps the run under way with the exercises it began with, in order, when others are added or moved", async () => {
    const { core, slug, learnerId, run, edit, finish } = await withRunUnderWay();

    await edit(([first, second, third, ...rest]) => [third, gap("They ___ here.", ["are"]), ...rest, second, first]);

    const picked = inOrderOf(EXERCISES, (await core.startGrammarRun(learnerId, slug))!);
    expect(picked.runId).toBe(run.runId);
    expect(picked.exercises.map(({ id }) => id)).toEqual(run.exercises.map(({ id }) => id));
    expect(picked.exercises.map(({ answered }) => answered?.right ?? null)).toEqual([true, ...Array(7).fill(null)]);
    // It is completed by its own exercises, the new one left out.
    expect(await finish()).toMatchObject({ total: 8 });
    // Done again, the lesson has the new one to draw, which comes before those met.
    const again = (await core.startGrammarRun(learnerId, slug))!;
    expect(again.exercises.map(({ prompt }) => prompt)).toContain("They ___ here.");
  });

  it("cancels the run under way when one of its exercises is removed, so the Learner starts over", async () => {
    const { core, slug, learnerId, run, edit, kept } = await withRunUnderWay();

    await edit((exercises) => [...exercises.slice(1), gap("They ___ here.", ["are"])]);

    expect(await kept()).toBe(false);
    const anew = (await core.startGrammarRun(learnerId, slug))!;
    expect(anew.exercises).toHaveLength(8);
    expect(anew.exercises.map(({ id }) => id)).not.toContain(run.exercises[0].id);
    expect(anew.exercises.every(({ answered }) => answered === null)).toBe(true);
    // The run it cancelled cannot be answered any more.
    await expect(
      core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "doesn't" }),
    ).rejects.toThrow(GrammarRunCancelledError);
  });

  it.each([
    ["removed", () => [] as GrammarExerciseInput[]],
    ["given another right answer", ({ id }: GrammarExercise) => [{ id, ...gap("They ___ here.", ["were"]) }]],
  ])("cancels only the runs that have the exercise %s", async (_, change) => {
    const { core, slug, signUp, edit, kept } = await withRunUnderWay();
    // The only one of its difficulty, so a run always draws it.
    await edit((exercises) => [...exercises, { ...gap("They ___ here.", ["are"]), difficulty: 2 }]);
    const otherId = (await core.ensureLearner(await signUp("later@example.com"))).id;
    const later = (await core.startGrammarRun(otherId, slug))!;
    expect(later.exercises.map(({ prompt }) => prompt)).toContain("They ___ here.");

    await edit((exercises) => [...exercises.slice(0, 8), ...change(exercises[8])]);

    expect(await kept()).toBe(true);
    expect((await core.startGrammarRun(otherId, slug))!.runId).not.toBe(later.runId);
  });

  const [CHOICE, GAP, ORDER] = EXERCISES;

  it.each<[string, number, GrammarExerciseInput]>([
    ["a new right option", 0, choice("She ___ a teacher.", ["is", "am", "are", "be"], 1)],
    ["a gap answer no longer accepted", 1, gap("She ___ like coffee.", ["didn't"])],
    ["new word order pieces", 2, order(["I", "walked", "to school"], [["I", "walked", "to school"]])],
    ["a right order taken away", 2, order(["I", "went", "to school"], [["to school", "I", "went"]])],
    ["an exercise of another kind", 0, gap("She ___ a teacher.", ["is"])],
    ["new text for the right option", 0, { ...CHOICE, options: ["are", "am", "is", "be"] } as GrammarExerciseInput],
  ])("cancels the run under way for %s", async (_, at, exercise) => {
    const { edit, kept } = await withRunUnderWay();

    await edit((exercises) => exercises.with(at, { ...exercise, id: exercises[at].id } as GrammarExercise));

    expect(await kept()).toBe(false);
  });

  it("cancels a run under way that has an error correction exercise only when a sentence it accepted is taken away", async () => {
    const { core, learnerId, slug, edit, finish } = await withRunUnderWay();
    const correction = { kind: "correction", prompt: "She very tall.", answers: ["She's very tall."], explanation: "Vì vậy." } as const;
    await edit((exercises) => [...exercises, correction]);
    // A first run never has the exercise, so this one is completed first.
    await finish();
    const later = (await core.startGrammarRun(learnerId, slug))!;
    expect(later.exercises.map(({ kind }) => kind)).toContain("correction");
    const kept = async () => (await core.startGrammarRun(learnerId, slug))!.runId === later.runId;

    await edit((exercises) => exercises.with(8, { ...exercises[8], prompt: "She so tall.", answers: ["She is so tall.", "She's very tall!"] } as GrammarExercise));
    expect(await kept()).toBe(true);
    await edit((exercises) => exercises.with(8, { ...exercises[8], answers: ["She is so tall."] } as GrammarExercise));
    expect(await kept()).toBe(false);
  });

  it.each<[string, number, GrammarExerciseInput]>([
    ["new option text", 0, { ...CHOICE, options: ["is", "am", "are", "was"] } as GrammarExerciseInput],
    ["a gap answer accepted more, the main one put second", 1, gap("She ___ like coffee.", ["does not", "Doesn't"])],
    ["a gap answer written in full in place of its contraction", 1, gap("She ___ like coffee.", ["does not"])],
    ["a comma added to a word order piece", 2, order(["I", "went,", "to school"], [["I", "went,", "to school"]])],
    ["a right order added", 2, { ...ORDER, orders: [["I", "went", "to school"], ["to school", "I", "went"]] } as GrammarExerciseInput],
  ])("keeps the run under way for %s", async (_, at, exercise) => {
    const { core, learnerId, run, edit, kept } = await withRunUnderWay();

    await edit((exercises) => exercises.with(at, { ...exercise, id: exercises[at].id } as GrammarExercise));

    expect(await kept()).toBe(true);
    // The new accepted answer counts for the Learner at once.
    if (exercise.kind === GAP.kind) {
      await expect(
        core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "does not" }),
      ).resolves.toMatchObject({ right: true });
    }
  });

  it("edits a hidden lesson the same way, its run under way cancelled by an exercise removed", async () => {
    const { operator, id, saved, save, kept } = await withRunUnderWay();
    /** Saves `change` while the lesson is hidden, then publishes it again. */
    const saveHidden = async (change: Partial<GrammarLessonInput>) => {
      await operator.hideGrammarLesson(id);
      await save(change);
      expect((await operator.getGrammarLesson(id))!.state).toBe("hidden");
      await operator.publishGrammarLesson(id);
    };

    await saveHidden({ explanation: "Giải thích mới." });
    expect(await kept()).toBe(true);
    await saveHidden({ exercises: [...(await saved()).slice(1), gap("They ___ here.", ["are"])] });
    expect(await kept()).toBe(false);
  });

  it("keeps a completed run's score and lá, and the path its best score, when exercises change", async () => {
    const { core, learnerId, edit, finish } = await withRunUnderWay();
    expect(await finish()).toMatchObject({ right: 2, total: 8 });
    const xp = await core.xp(learnerId);

    await edit(([first]) => fullBank([{ id: first.id, ...choice("She ___ a teacher.", ["is", "am", "are", "be"], 1) }]));

    expect(await core.xp(learnerId)).toEqual(xp);
    const [level] = await core.grammarPath(learnerId);
    expect(level.lessons[0]).toMatchObject({ status: "practiced", best: { right: 2, total: 8 } });
  });
});

describe("Keeping a published Grammar Lesson whole", () => {
  it("refuses a save that would leave it unfit to publish, saying why, and keeps it as it was", async () => {
    const { operator, id, save, kept } = await withRunUnderWay();
    const before = await operator.getGrammarLesson(id);

    const refused = save({ explanation: " ", exercises: [...fullBank(EXERCISES), gap("They ___ here.", ["are"], "")] });

    await expect(refused).rejects.toThrow(GrammarLessonIncompleteError);
    await expect(refused).rejects.toMatchObject({
      reasons: [{ kind: "no-explanation" }, { kind: "incomplete-exercise", position: 8, missing: ["explanation"] }],
    });
    expect(await operator.getGrammarLesson(id)).toEqual(before);
    expect(await kept()).toBe(true);
  });

  it("refuses a save that would leave too few exercises for a first Grammar Run", async () => {
    const { edit, saved, kept } = await withRunUnderWay();

    await expect(edit((exercises) => exercises.slice(1))).rejects.toMatchObject({
      reasons: [{ kind: "few-exercises", fit: 7 }],
    });
    expect(await saved()).toHaveLength(8);
    expect(await kept()).toBe(true);
  });

  it("makes audio in both accents for an example with new words, and saves it with them", async () => {
    const { core, operator, id, slug, save, heard } = await withRunUnderWay();

    await save({ examples: [{ english: "You **are** here.", vietnamese: "Bạn ở đây." }] });

    const [example] = (await operator.getGrammarLesson(id))!.examples;
    expect([heard(example.audioUk), heard(example.audioUs)]).toEqual(["uk:You are here.", "us:You are here."]);
    expect((await core.grammarLesson(slug))!.examples[0].audioUk).toBe(example.audioUk);
  });

  it("saves nothing when an example's audio cannot be made", async () => {
    let down = true;
    const { operator, id, save } = await withRunUnderWay({ fail: (_, accent) => down && accent === "us" });
    const before = await operator.getGrammarLesson(id);
    const edit = () => save({ examples: [{ english: "You **are** here.", vietnamese: "Bạn ở đây." }] });

    await expect(edit()).rejects.toMatchObject(new GrammarExampleAudioError([{ position: 0, accent: "us" }]));
    expect(await operator.getGrammarLesson(id)).toEqual(before);

    down = false;
    await edit();
    expect((await operator.getGrammarLesson(id))!.examples[0]).toMatchObject({ english: "You **are** here." });
  });
});
