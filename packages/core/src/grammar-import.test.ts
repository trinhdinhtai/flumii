import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GrammarImportValidationError, type ContentFile, type GrammarExerciseInput } from ".";
import { createFakeWordAudio, createTestCore, fullBank, inOrderOf } from "./testing";

const now = new Date("2026-12-17T08:00:00Z");

/** As many exercises as a published lesson needs, none of EXERCISES. */
const BANK = fullBank([]);

/** A Grammar Lesson file, with `overrides` on top. */
function lessonFile(overrides: Record<string, unknown> = {}, source = "content/grammar/a1/01-to-be.json"): ContentFile {
  return {
    source,
    content: {
      title: "Động từ to be",
      level: "A1",
      explanation: "Động từ **to be** có ba dạng: am, is, are.\n\nDùng am với I.",
      examples: [
        { english: "I **am** a student.", vietnamese: "Tôi là học sinh." },
        { english: "She **is** happy.", vietnamese: "Cô ấy vui." },
      ],
      exercises: BANK,
      ...overrides,
    },
  };
}

const EXERCISES = [
  { kind: "choice", prompt: "She ___ happy.", options: ["is", "are", "am", "be"], answer: 0, explanation: "She đi với is." },
  { kind: "gap", prompt: "They ___ here. (not)", answers: ["aren't", "are not"], explanation: "They đi với are." },
  { kind: "order", prompt: "Bạn có mệt không?", orders: [["are", "you", "tired"]], end: "?", explanation: "Đảo are lên đầu." },
];

async function setUp({ fail }: { fail?: (text: string) => boolean } = {}) {
  const audio = createFakeWordAudio({ fail });
  const test = await createTestCore({ now, wordAudio: audio.wordAudio });
  const operator = await test.signInOperator();
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  return { ...test, ...audio, operator, learnerId };
}

/** The one Grammar Lesson there is, as an Operator reads it. */
async function onlyLesson(operator: Awaited<ReturnType<typeof setUp>>["operator"]) {
  const [{ id }] = await operator.listGrammarLessons();
  return (await operator.getGrammarLesson(id))!;
}

describe("Grammar Lesson import", () => {
  it("creates published lessons, with audio in both accents, in the order of the files", async () => {
    const { core, heard, learnerId } = await setUp();

    const summary = await core.importGrammarLessons([
      lessonFile(),
      lessonFile({ title: "Mạo từ a, an", explanation: "Dùng **a** trước phụ âm." }, "content/grammar/a1/02-a-an.json"),
    ]);

    expect(summary).toEqual({
      created: ["A1/Động từ to be", "A1/Mạo từ a, an"],
      updated: [],
      exercisesAdded: [],
      exercisesUpdated: [],
      pointsNotTaught: [],
      pointsAdded: [],
      published: ["A1/Động từ to be", "A1/Mạo từ a, an"],
      unpublished: [],
    });
    expect((await core.grammarPath(learnerId)).map(({ level, lessons }) => [level, lessons.map((l) => l.title)])).toEqual([
      ["A1", ["Động từ to be", "Mạo từ a, an"]],
    ]);
    const lesson = (await core.grammarLesson("dong-tu-to-be-a1"))!;
    expect(lesson.explanation).toBe("Động từ **to be** có ba dạng: am, is, are.\n\nDùng am với I.");
    expect(heard(lesson.examples[0].audioUk)).toBe("uk:I am a student.");
    expect(heard(lesson.examples[0].audioUs)).toBe("us:I am a student.");
  });

  it("leaves a lesson its level already has as it is, whatever the case of its title", async () => {
    const { core, operator } = await setUp();
    await core.importGrammarLessons([lessonFile()]);

    const summary = await core.importGrammarLessons([
      lessonFile({ title: "động từ TO BE", explanation: "Khác." }),
      lessonFile({ level: "A2" }, "content/grammar/a2/01-to-be.json"),
    ]);

    expect(summary.created).toEqual(["A2/Động từ to be"]);
    const lessons = await operator.listGrammarLessons();
    expect(lessons.map((l) => [l.level, l.title])).toEqual([
      ["A1", "Động từ to be"],
      ["A2", "Động từ to be"],
    ]);
    expect((await core.grammarLesson("dong-tu-to-be-a1"))!.explanation).not.toBe("Khác.");
  });

  it("gives lessons already there the explanation of their files when told to update, and changes nothing else", async () => {
    const { core } = await setUp();
    const other = lessonFile({ title: "Mạo từ a, an" }, "content/grammar/a1/02-a-an.json");
    await core.importGrammarLessons([lessonFile(), other]);
    const before = (await core.grammarLesson("dong-tu-to-be-a1"))!;

    const files = [
      lessonFile({ explanation: "Mới.  ", examples: [{ english: "He **is** here.", vietnamese: "Anh ấy ở đây." }] }),
      other,
    ];
    const summary = await core.importGrammarLessons(files, { update: true });

    expect(summary).toEqual({ created: [], updated: ["A1/Động từ to be"], exercisesAdded: [], exercisesUpdated: [], pointsNotTaught: [], pointsAdded: [], published: [], unpublished: [] });
    expect(await core.grammarLesson("dong-tu-to-be-a1")).toEqual({ ...before, explanation: "Mới." });
    expect((await core.importGrammarLessons(files, { update: true })).updated).toEqual([]);
  });

  it("creates lessons with the exercises of their files", async () => {
    const { core, learnerId } = await setUp();

    await core.importGrammarLessons([lessonFile({ exercises: [...EXERCISES, ...BANK.slice(3)] })]);

    const run = inOrderOf(EXERCISES, (await core.startGrammarRun(learnerId, "dong-tu-to-be-a1"))!);
    expect(run.exercises.slice(0, 3).map(({ kind, prompt }) => [kind, prompt])).toEqual([
      ["choice", "She ___ happy."],
      ["gap", "They ___ here. (not)"],
      ["order", "Bạn có mệt không?"],
    ]);
    expect(run.exercises[2]).toMatchObject({ end: "?" });
    expect([...(run.exercises[2] as { pieces: string[] }).pieces].sort()).toEqual(["are", "tired", "you"]);
  });

  it("gives a published lesson more exercises when told to update, and never takes any away", async () => {
    const { core, learnerId } = await setUp();
    await core.importGrammarLessons([lessonFile()]);
    const before = (await core.grammarLesson("dong-tu-to-be-a1"))!;
    expect((await core.importGrammarLessons([lessonFile({ exercises: EXERCISES })])).exercisesAdded).toEqual([]);

    const summary = await core.importGrammarLessons([lessonFile({ exercises: EXERCISES })], { update: true });

    expect(summary).toMatchObject({ updated: [], exercisesAdded: ["A1/Động từ to be"] });
    expect(await core.grammarLesson("dong-tu-to-be-a1")).toEqual({ ...before, exerciseCount: 11 });
    const run = await core.startGrammarRun(learnerId, "dong-tu-to-be-a1");
    const again = await core.importGrammarLessons([lessonFile({ exercises: EXERCISES.slice(1) })], { update: true });
    expect(again.exercisesAdded).toEqual([]);
    expect(await core.startGrammarRun(learnerId, "dong-tu-to-be-a1")).toEqual(run);
  });

  it("creates lessons that teach the Grammar Points of their files", async () => {
    const { core, operator } = await setUp();

    const summary = await core.importGrammarLessons([lessonFile({ points: ["to-be", "personal-pronouns"] })]);

    expect(summary.pointsAdded).toEqual([]);
    expect((await onlyLesson(operator)).points).toEqual(["to-be", "personal-pronouns"]);
  });

  it("gives a lesson already there the Grammar Points of its file, and changes nothing else", async () => {
    const { core, operator, learnerId } = await setUp();
    await core.importGrammarLessons([lessonFile()]);
    const before = await onlyLesson(operator);
    const run = await core.startGrammarRun(learnerId, "dong-tu-to-be-a1");
    const file = lessonFile({ points: ["to-be"], explanation: "Khác.", exercises: EXERCISES });

    const summary = await core.importGrammarLessons([file]);

    expect(summary).toMatchObject({ created: [], updated: [], exercisesAdded: [], pointsAdded: ["A1/Động từ to be"] });
    expect(await onlyLesson(operator)).toEqual({
      ...before,
      points: ["to-be"],
      // About no point until now, they are about the first the lesson teaches.
      exercises: before.exercises.map((exercise) => ({ ...exercise, point: "to-be" })),
    });
    expect(await core.startGrammarRun(learnerId, "dong-tu-to-be-a1")).toEqual(run);
  });

  it("never replaces the Grammar Points a lesson has, even when told to update", async () => {
    const { core, operator } = await setUp();
    await core.importGrammarLessons([lessonFile({ points: ["to-be"] })]);
    const { id, ...lesson } = await onlyLesson(operator);
    const exercises = lesson.exercises.map((exercise) => ({ ...exercise, point: "articles" }));
    await operator.saveGrammarLesson(id, { ...lesson, points: ["articles"], exercises });

    const summary = await core.importGrammarLessons([lessonFile({ points: ["to-be"] })], { update: true });

    expect(summary.pointsAdded).toEqual([]);
    expect((await onlyLesson(operator)).points).toEqual(["articles"]);
  });

  it("lists Grammar Points the catalogue does not have, with their file, and imports nothing", async () => {
    const { core, operator } = await setUp();

    const error = await core
      .importGrammarLessons([
        lessonFile({ points: ["to-be", "to-bee"] }, "one.json"),
        lessonFile({ level: "A2", points: "to-be" }, "two.json"),
      ])
      .catch((e: unknown) => e);

    expect((error as GrammarImportValidationError).problems).toEqual([
      'one.json: points[1]: there is no Grammar Point "to-bee"',
      "two.json: points: must be a list of Grammar Point codes",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  it("lists what is wrong with exercises, and imports nothing", async () => {
    const { core, operator } = await setUp();
    const [choice, gap, order] = EXERCISES;

    const error = await core
      .importGrammarLessons([
        lessonFile({ exercises: [{ ...choice, options: ["is", "are"] }, { ...gap, prompt: "No gap." }, order] }, "one.json"),
        lessonFile({ level: "A2", exercises: [{ ...choice, explanation: "" }, { kind: "match", prompt: "a", explanation: "b" }] }, "two.json"),
      ])
      .catch((e: unknown) => e);

    expect((error as GrammarImportValidationError).problems).toEqual([
      "one.json: exercises[0]: option-count",
      "one.json: exercises[1]: gap-count",
      "two.json: exercises[0].explanation: must not be blank",
      "two.json: exercises[1].kind: must be one of choice, gap, order, correction, rewrite, cloze, judge, matching",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  const CORRECTION = { kind: "correction", prompt: "She very tall.", answers: ["She is very tall."], explanation: "Cần is." };
  const REWRITE = {
    kind: "rewrite",
    prompt: "Study hard or you will fail.",
    instruction: "Bắt đầu bằng If.",
    answers: ["If you don't study hard, you will fail."],
    explanation: "Điều kiện loại 1.",
  };

  it("creates error correction and rewriting exercises, the same sentence once for each instruction", async () => {
    const { core, operator } = await setUp();
    const unless = { ...REWRITE, instruction: "Dùng unless.", answers: ["Unless you study hard, you will fail."] };
    const file = lessonFile({ exercises: [CORRECTION, REWRITE, unless, ...BANK] });

    await core.importGrammarLessons([file]);

    const { exercises } = await onlyLesson(operator);
    expect(exercises.slice(0, 3)).toMatchObject([CORRECTION, REWRITE, unless]);
    expect(await core.importGrammarLessons([file], { update: true })).toMatchObject({ exercisesAdded: [], exercisesUpdated: [] });
    expect((await onlyLesson(operator)).exercises).toEqual(exercises);
  });

  it("lists what is wrong with error correction and rewriting exercises, and imports nothing", async () => {
    const { core, operator } = await setUp();
    const problemsOf = async (...exercises: unknown[]) => {
      const error = await core.importGrammarLessons([lessonFile({ exercises }, "one.json")]).catch((e: unknown) => e);
      return (error as GrammarImportValidationError).problems;
    };

    expect(
      await problemsOf(
        { ...CORRECTION, answers: "She is very tall." },
        { ...REWRITE, instruction: " " },
        { ...REWRITE, prompt: "I am tall.", answers: undefined },
        REWRITE,
        REWRITE,
      ),
    ).toEqual([
      "one.json: exercises[0].answers: must be a list of texts",
      "one.json: exercises[1].instruction: must not be blank",
      "one.json: exercises[2].answers: must be a list of texts",
      "one.json: exercises[4]: has the kind, prompt and instruction of exercises[3]",
    ]);
    expect(await problemsOf({ ...CORRECTION, answers: [] }, { ...CORRECTION, prompt: "She's very tall" })).toEqual([
      "one.json: exercises[0]: no-answers",
      "one.json: exercises[1]: prompt-accepted",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  it("creates cloze exercises, each gap with its accepted answers", async () => {
    const { core, operator } = await setUp();
    const written = {
      kind: "cloze",
      prompt: "I ___ (be) tired. They ___ (be) not.",
      gaps: [["am"], ["are", "were"]],
      explanation: "I đi với am, they đi với are.",
    };

    await core.importGrammarLessons([lessonFile({ exercises: [written, ...BANK] })]);

    expect((await onlyLesson(operator)).exercises[0]).toMatchObject(written);
  });

  it("lists what is wrong with cloze exercises, and imports nothing", async () => {
    const { core, operator } = await setUp();
    const written = (prompt: string, gaps: unknown) => ({ kind: "cloze", prompt, gaps, explanation: "Vì vậy." });

    const shapes = lessonFile(
      { exercises: [written("A ___ b ___.", undefined), written("C ___ d ___.", ["am", "are"]), written("E ___ f ___.", [["am"], [1]])] },
      "one.json",
    );
    const counts = lessonFile(
      { title: "Bài hai", exercises: [written("A ___.", [["am"]]), written("B ___ c ___.", [["am"]]), written("D ___ e ___.", [["am"], []])] },
      "two.json",
    );
    const error = await core.importGrammarLessons([shapes, counts]).catch((e) => e);

    expect(error).toBeInstanceOf(GrammarImportValidationError);
    expect(error.problems).toEqual([
      "one.json: exercises[0].gaps: must be a list, for each gap, of a list of texts",
      "one.json: exercises[1].gaps: must be a list, for each gap, of a list of texts",
      "one.json: exercises[2].gaps: must be a list, for each gap, of a list of texts",
      "two.json: exercises[0]: few-gaps",
      "two.json: exercises[1]: gap-answers",
      "two.json: exercises[2]: no-answers",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  it("creates right-or-wrong exercises, a wrong sentence with its accepted corrections", async () => {
    const { core, operator } = await setUp();
    const correct = { kind: "judge", prompt: "They are late.", correct: true, explanation: "They đi với are." };
    const wrong = {
      kind: "judge",
      prompt: "She very tall.",
      correct: false,
      corrections: ["She is very tall."],
      explanation: "Cần is.",
    };

    await core.importGrammarLessons([lessonFile({ exercises: [correct, wrong, ...BANK] })]);

    expect((await onlyLesson(operator)).exercises.slice(0, 2)).toMatchObject([{ ...correct, corrections: [] }, wrong]);
  });

  it("lists what is wrong with right-or-wrong exercises, and imports nothing", async () => {
    const { core, operator } = await setUp();
    const written = (prompt: string, rest: object) => ({ kind: "judge", prompt, explanation: "Vì vậy.", ...rest });

    const shapes = lessonFile(
      {
        exercises: [
          written("A is.", { corrections: ["B is."] }),
          written("B is.", { correct: "false" }),
          written("C is.", { correct: false }),
          written("D is.", { correct: true, corrections: ["E is."] }),
        ],
      },
      "one.json",
    );
    const corrections = lessonFile(
      {
        title: "Bài hai",
        exercises: [written("A be.", { correct: false, corrections: [] }), written("B be.", { correct: false, corrections: ["b be"] })],
      },
      "two.json",
    );
    const error = await core.importGrammarLessons([shapes, corrections]).catch((e) => e);

    expect(error).toBeInstanceOf(GrammarImportValidationError);
    expect(error.problems).toEqual([
      "one.json: exercises[0].correct: must be true or false",
      "one.json: exercises[1].correct: must be true or false",
      "one.json: exercises[2].corrections: must be a list of texts, as the sentence is wrong",
      "one.json: exercises[3].corrections: must be left out, as the sentence is correct",
      "two.json: exercises[0]: no-corrections",
      "two.json: exercises[1]: prompt-accepted",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  const MATCHING = {
    kind: "matching",
    prompt: "Ghép hai vế thành câu đúng.",
    pairs: [
      { left: "I", right: "am tired." },
      { left: "She", right: "is a teacher." },
      { left: "They", right: "are at home." },
    ],
    explanation: "I đi với am, she đi với is, they đi với are.",
  };

  it("creates matching exercises, told apart by their left halves when imported again", async () => {
    const { core, operator } = await setUp();
    const other = {
      ...MATCHING,
      pairs: [{ left: "We", right: "are late." }, { left: "He", right: "is tall." }, { left: "I", right: "am hungry." }],
    };
    const file = lessonFile({ exercises: [MATCHING, other, ...BANK] });

    await core.importGrammarLessons([file]);

    const { exercises } = await onlyLesson(operator);
    expect(exercises.slice(0, 2)).toMatchObject([MATCHING, other]);
    expect(await core.importGrammarLessons([file], { update: true })).toMatchObject({ exercisesAdded: [], exercisesUpdated: [] });
    const moved = lessonFile({ exercises: [{ ...MATCHING, pairs: MATCHING.pairs.toReversed() }, other, ...BANK] });
    expect(await core.importGrammarLessons([moved], { update: true })).toMatchObject({ exercisesAdded: [], exercisesUpdated: [] });
    expect((await onlyLesson(operator)).exercises).toEqual(exercises);
  });

  it("lists what is wrong with matching exercises, and imports nothing", async () => {
    const { core, operator } = await setUp();
    const [i, she, they] = MATCHING.pairs;
    const written = (prompt: string, pairs: unknown) => ({ ...MATCHING, prompt, pairs });

    const shapes = lessonFile(
      {
        exercises: [
          written("A", undefined),
          written("B", [i, she, ["They", "are at home."]]),
          written("C", [i, she, { left: "They", right: " " }]),
          MATCHING,
          MATCHING,
        ],
      },
      "one.json",
    );
    const pairs = lessonFile(
      {
        title: "Bài hai",
        exercises: [written("A", [i, she]), written("B", [i, she, { ...they, right: she.right }]), written("C", [i, she, { ...they, left: "She" }])],
      },
      "two.json",
    );
    const error = await core.importGrammarLessons([shapes, pairs]).catch((e) => e);

    expect(error).toBeInstanceOf(GrammarImportValidationError);
    expect(error.problems).toEqual([
      "one.json: exercises[0].pairs: must be a list of pairs, each with a left and a right text",
      "one.json: exercises[1].pairs: must be a list of pairs, each with a left and a right text",
      "one.json: exercises[2].pairs: must be a list of pairs, each with a left and a right text",
      "one.json: exercises[4]: has the kind, prompt and left halves of exercises[3]",
      "two.json: exercises[0]: few-pairs",
      "two.json: exercises[1]: same-rights",
      "two.json: exercises[2]: same-lefts",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  const [CHOICE, GAP, ORDER] = EXERCISES;
  const POINTS = ["to-be", "personal-pronouns"];
  /** The difficulty and Grammar Point of each exercise of the lesson, by its prompt. */
  const placed = async (operator: Awaited<ReturnType<typeof setUp>>["operator"]) =>
    (await onlyLesson(operator)).exercises.map(({ prompt, difficulty, point }) => [prompt, difficulty, point]);

  it("creates exercises with the difficulty and Grammar Point of their files", async () => {
    const { core, operator } = await setUp();

    await core.importGrammarLessons([
      lessonFile({ points: POINTS, exercises: [CHOICE, { ...GAP, difficulty: 3, point: "personal-pronouns" }, ...BANK] }),
    ]);

    expect((await placed(operator)).slice(0, 2)).toEqual([
      [CHOICE.prompt, 1, "to-be"],
      [GAP.prompt, 3, "personal-pronouns"],
    ]);
  });

  it("lists wrong difficulties, points the lesson does not teach and exercises given twice, and imports nothing", async () => {
    const { core, operator } = await setUp();

    const error = await core
      .importGrammarLessons([
        lessonFile(
          {
            points: POINTS,
            exercises: [
              { ...CHOICE, difficulty: 4 },
              { ...GAP, difficulty: "2", point: "articles" },
              { ...ORDER, point: 1 },
              { ...CHOICE, prompt: ` ${CHOICE.prompt}  ` },
            ],
          },
          "one.json",
        ),
      ])
      .catch((e: unknown) => e);

    expect((error as GrammarImportValidationError).problems).toEqual([
      "one.json: exercises[0].difficulty: must be 1, 2 or 3",
      "one.json: exercises[1].difficulty: must be 1, 2 or 3",
      "one.json: exercises[1].point: must be one of the points of the lesson",
      "one.json: exercises[2].point: must be one of the points of the lesson",
      "one.json: exercises[3]: has the kind and prompt of exercises[0]",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  it("adds the exercises a lesson lacks when told to update, and places those it has, over none of the Operator's words", async () => {
    const { core, operator, learnerId } = await setUp();
    await core.importGrammarLessons([lessonFile({ points: POINTS, exercises: [CHOICE, GAP, ...BANK] })]);
    const { id, ...lesson } = await onlyLesson(operator);
    const written: GrammarExerciseInput = { kind: "gap", prompt: "We ___ here.", answers: ["are"], explanation: "We đi với are." };
    await operator.saveGrammarLesson(id, {
      ...lesson,
      exercises: [{ ...lesson.exercises[0], explanation: "Lời của Operator." }, ...lesson.exercises.slice(1), written],
    });
    const before = (await onlyLesson(operator)).exercises;
    const run = await core.startGrammarRun(learnerId, "dong-tu-to-be-a1");
    const file = lessonFile({
      points: POINTS,
      exercises: [
        { ...ORDER, difficulty: 3, point: "personal-pronouns" },
        { ...CHOICE, difficulty: 2, point: "personal-pronouns", explanation: "Lời của file." },
        // Says neither, so it keeps what it has.
        GAP,
      ],
    });
    expect(await core.importGrammarLessons([file])).toMatchObject({ exercisesAdded: [], exercisesUpdated: [] });
    expect((await onlyLesson(operator)).exercises).toEqual(before);

    const summary = await core.importGrammarLessons([file], { update: true });

    expect(summary).toMatchObject({ exercisesAdded: ["A1/Động từ to be"], exercisesUpdated: ["A1/Động từ to be"] });
    const after = (await onlyLesson(operator)).exercises;
    expect(after.slice(0, 11)).toEqual([{ ...before[0], difficulty: 2, point: "personal-pronouns" }, ...before.slice(1)]);
    expect(after.slice(11)).toMatchObject([{ prompt: ORDER.prompt, position: 11, difficulty: 3, point: "personal-pronouns" }]);
    expect(await core.startGrammarRun(learnerId, "dong-tu-to-be-a1")).toEqual(run);

    const again = await core.importGrammarLessons([file], { update: true });
    expect(again).toMatchObject({ exercisesAdded: [], exercisesUpdated: [] });
    expect((await onlyLesson(operator)).exercises).toEqual(after);
  });

  it("gives no exercise a point an Operator took off the lesson, leaves out those it lacks about it, and says so", async () => {
    const { core, operator } = await setUp();
    await core.importGrammarLessons([lessonFile({ points: ["to-be"], exercises: [...BANK, CHOICE] })]);
    const file = lessonFile({
      points: POINTS,
      exercises: [
        { ...CHOICE, difficulty: 2, point: "personal-pronouns" },
        { ...GAP, point: "personal-pronouns" },
        { ...ORDER, difficulty: 2, point: "to-be" },
      ],
    });

    const summary = await core.importGrammarLessons([file], { update: true });

    expect(summary.pointsNotTaught).toEqual([{ lesson: "A1/Động từ to be", points: ["personal-pronouns"] }]);
    expect((await placed(operator)).slice(8)).toEqual([
      [CHOICE.prompt, 2, "to-be"],
      [ORDER.prompt, 2, "to-be"],
    ]);
  });

  it("keeps a lesson a draft when its audio cannot be made, and finishes it on the next run", async () => {
    let broken = true;
    const { core, learnerId } = await setUp({ fail: (text) => broken && text === "She is happy." });

    const first = await core.importGrammarLessons([lessonFile()]);
    expect(first.published).toEqual([]);
    expect(first.unpublished).toEqual([
      {
        lesson: "A1/Động từ to be",
        reasons: [{ kind: "incomplete-example", position: 1, missing: ["audioUk", "audioUs"] }],
      },
    ]);
    expect(await core.grammarPath(learnerId)).toEqual([]);

    broken = false;
    const second = await core.importGrammarLessons([lessonFile()]);
    expect(second).toEqual({ created: [], updated: [], exercisesAdded: [], exercisesUpdated: [], pointsNotTaught: [], pointsAdded: [], published: ["A1/Động từ to be"], unpublished: [] });
  });

  it("imports nothing when any file is wrong, listing every problem", async () => {
    const { core, operator } = await setUp();

    const error = await core
      .importGrammarLessons([
        lessonFile(),
        lessonFile({ level: "A0", explanation: " " }, "content/grammar/bad.json"),
        lessonFile({ examples: [{ english: "I **am a student.", vietnamese: "" }] }, "content/grammar/marks.json"),
        lessonFile({}, "content/grammar/again.json"),
      ])
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GrammarImportValidationError);
    expect((error as GrammarImportValidationError).problems).toEqual([
      "content/grammar/bad.json: level: must be one of A1, A2, B1, B2, C1, C2",
      "content/grammar/bad.json: explanation: must not be blank",
      "content/grammar/marks.json: examples[0].english: has a ** mark that is not closed",
      "content/grammar/marks.json: examples[0].vietnamese: must not be blank",
      "content/grammar/again.json: title: A1 already has this lesson, in content/grammar/a1/01-to-be.json",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  it("publishes every lesson in content/grammar, each teaching a Grammar Point", async () => {
    const { core, operator } = await setUp();
    const dir = path.join(import.meta.dirname, "../../../content", "grammar");
    const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".json")).sort();
    const files = await Promise.all(
      names.map(async (name) => ({ source: name, content: JSON.parse(await readFile(path.join(dir, name), "utf8")) })),
    );

    const summary = await core.importGrammarLessons(files);
    expect(summary.unpublished).toEqual([]);
    expect(summary.published).toHaveLength(files.length);
    const lessons = await Promise.all(
      (await operator.listGrammarLessons()).map(async ({ id }) => (await operator.getGrammarLesson(id))!),
    );
    expect(lessons.filter(({ points }) => points.length === 0).map(({ title }) => title)).toEqual([]);
  });
});
