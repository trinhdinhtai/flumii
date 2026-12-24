import { describe, expect, it } from "vitest";
import {
  GrammarExampleAudioError,
  GrammarLessonIncompleteError,
  GrammarRunCancelledError,
  type Accent,
  type GrammarExerciseInput,
  type GrammarLessonInput,
  type GrammarRunToDo,
} from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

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

/** A published Grammar Lesson, and a Learner who answered its first exercise right, with the run left unfinished. */
async function withRunUnderWay({
  fail,
  exercises = EXERCISES,
}: { fail?: (text: string, accent: Accent) => boolean; exercises?: GrammarExerciseInput[] } = {}) {
  const lesson = { ...LESSON, exercises };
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
  const run = (await test.core.startGrammarRun(learnerId, slug))!;
  await test.core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, {
    kind: "choice",
    option: optionsOf(run).indexOf("is"),
  });
  /** Saves `change` over the lesson, the rest left as it was. */
  const save = (change: Partial<GrammarLessonInput>) => operator.saveGrammarLesson(id, { ...lesson, ...change });
  /** Whether the Learner's run is still the one under way. */
  const kept = async () => (await test.core.startGrammarRun(learnerId, slug))!.runId === run.runId;
  return { ...test, operator, id, slug, learnerId, run, save, kept, heard };
}

function optionsOf(run: GrammarRunToDo): string[] {
  const exercise = run.exercises[0];
  if (exercise.kind !== "choice") throw new Error("The first exercise is not multiple choice");
  return exercise.options;
}

describe("Editing a published Grammar Lesson", () => {
  it("saves new text and keeps the Learner's run under way, answers and all", async () => {
    const { core, slug, learnerId, run, save, operator, id } = await withRunUnderWay();

    await save({
      explanation: "Động từ to be nói ai là gì.",
      exercises: [
        choice("She ___ my teacher.", ["is", "am", "are", "was"], 0, "Chủ ngữ số ít dùng is."),
        gap("He ___ like tea.", ["doesn't"], "Phủ định ngôi thứ ba."),
        {
          kind: "order",
          prompt: "Xếp lại câu.",
          pieces: ["I", "went", "to school"],
          end: "!",
          orders: [["I", "went", "to school"]],
          explanation: "Vì vậy.",
        },
      ],
    });

    const picked = (await core.startGrammarRun(learnerId, slug))!;
    expect(picked.runId).toBe(run.runId);
    expect(picked.exercises.map(({ prompt }) => prompt)).toEqual(["She ___ my teacher.", "He ___ like tea.", "Xếp lại câu."]);
    expect(picked.exercises[0].answered).toMatchObject({ right: true, explanation: "Chủ ngữ số ít dùng is." });
    expect((await operator.getGrammarLesson(id))!.state).toBe("published");
  });

  it("changes the Grammar Points it teaches and keeps the Learner's run under way", async () => {
    const { save, kept, operator, id } = await withRunUnderWay();
    const points = async () => (await operator.getGrammarLesson(id))!.points;

    await save({ points: ["to-be", "personal-pronouns", "to-be"] });
    expect(await points()).toEqual(["to-be", "personal-pronouns"]);
    await save({ points: ["personal-pronouns"] });
    expect(await points()).toEqual(["personal-pronouns"]);
    await save({ points: [] });
    expect(await points()).toEqual([]);

    expect(await kept()).toBe(true);
  });

  it("cancels the run under way when an exercise is added or removed, so the Learner starts over", async () => {
    for (const exercises of [[...EXERCISES, gap("They ___ here.", ["are"])], EXERCISES.slice(1)]) {
      const { core, slug, learnerId, run, save, kept } = await withRunUnderWay();

      await save({ exercises });

      expect(await kept()).toBe(false);
      const anew = (await core.startGrammarRun(learnerId, slug))!;
      expect(anew.exercises.map(({ prompt }) => prompt)).toEqual(exercises.map(({ prompt }) => prompt));
      expect(anew.exercises.every(({ answered }) => answered === null)).toBe(true);
      // The run it cancelled cannot be answered any more.
      await expect(
        core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "doesn't" }),
      ).rejects.toThrow(GrammarRunCancelledError);
    }
  });

  const [CHOICE, GAP, ORDER] = EXERCISES;
  const changing = (at: number, exercise: GrammarExerciseInput) => EXERCISES.with(at, exercise);

  it.each([
    ["a new right option", changing(0, choice("She ___ a teacher.", ["is", "am", "are", "be"], 1))],
    ["a gap answer no longer accepted", changing(1, gap("She ___ like coffee.", ["does not"]))],
    ["new word order pieces", changing(2, order(["I", "walked", "to school"], [["I", "walked", "to school"]]))],
    ["a right order taken away", changing(2, order(["I", "went", "to school"], [["to school", "I", "went"]]))],
    ["an exercise of another kind", changing(0, gap("She ___ a teacher.", ["is"]))],
    ["new text for the right option", changing(0, { ...CHOICE, options: ["are", "am", "is", "be"] } as GrammarExerciseInput)],
  ])("cancels the run under way for %s", async (_, exercises) => {
    const { save, kept } = await withRunUnderWay();

    await save({ exercises });

    expect(await kept()).toBe(false);
  });

  it.each([
    ["new option text", changing(0, { ...CHOICE, options: ["is", "am", "are", "was"] } as GrammarExerciseInput)],
    ["a gap answer accepted more, the main one put second", changing(1, gap("She ___ like coffee.", ["does not", "Doesn't"]))],
    ["a right order added", changing(2, { ...ORDER, orders: [["I", "went", "to school"], ["to school", "I", "went"]] } as GrammarExerciseInput)],
  ])("keeps the run under way for %s", async (_, exercises) => {
    const { core, learnerId, run, save, kept } = await withRunUnderWay();

    await save({ exercises });

    expect(await kept()).toBe(true);
    // The new accepted answer counts for the Learner at once.
    if (exercises[1] !== GAP) {
      await expect(
        core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "does not" }),
      ).resolves.toMatchObject({ right: true });
    }
  });

  it("cancels the run under way when exercises that score alike swap places", async () => {
    const she = choice("She ___ a teacher.", ["is", "am", "are", "be"], 0);
    const he = choice("He ___ a doctor.", ["is", "am", "are", "be"], 0);
    const { save, kept } = await withRunUnderWay({ exercises: [she, he] });

    await save({ exercises: [he, she] });

    expect(await kept()).toBe(false);
  });

  it("edits a hidden lesson the same way, its run under way cancelled by a new exercise", async () => {
    const { operator, id, save, kept } = await withRunUnderWay();
    /** Saves `change` while the lesson is hidden, then publishes it again. */
    const saveHidden = async (change: Partial<GrammarLessonInput>) => {
      await operator.hideGrammarLesson(id);
      await save(change);
      expect((await operator.getGrammarLesson(id))!.state).toBe("hidden");
      await operator.publishGrammarLesson(id);
    };

    await saveHidden({ explanation: "Giải thích mới." });
    expect(await kept()).toBe(true);
    await saveHidden({ exercises: EXERCISES.slice(1) });
    expect(await kept()).toBe(false);
  });

  it("keeps a completed run's score and lá, and the path its best score, when exercises change", async () => {
    const { core, learnerId, run, save } = await withRunUnderWay();
    await core.answerGrammarExercise(learnerId, run.runId, run.exercises[1].id, { kind: "gap", text: "don't" });
    const third = run.exercises[2];
    if (third.kind !== "order") throw new Error("The third exercise is not word order");
    const done = await core.answerGrammarExercise(learnerId, run.runId, third.id, {
      kind: "order",
      pieces: ["I", "went", "to school"].map((piece) => third.pieces.indexOf(piece)),
    });
    expect(done!.completed).toMatchObject({ right: 2, total: 3 });
    const xp = await core.xp(learnerId);

    await save({ exercises: EXERCISES.slice(0, 2) });

    expect(await core.xp(learnerId)).toEqual(xp);
    const [level] = await core.grammarPath(learnerId);
    expect(level.lessons[0]).toMatchObject({ status: "completed", best: { right: 2, total: 3 } });
  });
});

describe("Keeping a published Grammar Lesson whole", () => {
  it("refuses a save that would leave it unfit to publish, saying why, and keeps it as it was", async () => {
    const { operator, id, save, kept } = await withRunUnderWay();
    const before = await operator.getGrammarLesson(id);

    const refused = save({ explanation: " ", exercises: [...EXERCISES, gap("They ___ here.", ["are"], "")] });

    await expect(refused).rejects.toThrow(GrammarLessonIncompleteError);
    await expect(refused).rejects.toMatchObject({
      reasons: [{ kind: "no-explanation" }, { kind: "incomplete-exercise", position: 3, missing: ["explanation"] }],
    });
    expect(await operator.getGrammarLesson(id)).toEqual(before);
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
