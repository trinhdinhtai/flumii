import { describe, expect, it } from "vitest";
import {
  GrammarExampleError,
  GrammarExerciseError,
  GrammarExercisePointError,
  GrammarLessonNotDraftError,
  NotOperatorError,
  TtsNotConfiguredError,
  type GrammarExerciseInput,
  type GrammarLessonDetails,
  type GrammarLessonInput,
  type WordAudio,
} from ".";
import { createFakeWordAudio, createTestCore, fullBank } from "./testing";

const now = new Date("2026-12-16T08:00:00Z");

describe("Writing a Grammar Lesson", () => {
  it("creates an empty draft at the end of its level", async () => {
    const { signInOperator } = await createTestCore({ now });
    const operator = await signInOperator();

    await operator.createGrammarLesson({ title: "Thì hiện tại đơn", level: "A1" });
    await operator.createGrammarLesson({ title: "Câu bị động cơ bản", level: "A2" });
    const { id } = await operator.createGrammarLesson({ title: "  Động từ   to be ", level: "A1" });

    expect(await operator.getGrammarLesson(id)).toMatchObject({
      title: "Động từ to be",
      level: "A1",
      state: "draft",
      explanation: "",
      examples: [],
    });
    expect((await operator.listGrammarLessons()).map((l) => [l.level, l.title])).toEqual([
      ["A1", "Thì hiện tại đơn"],
      ["A1", "Động từ to be"],
      ["A2", "Câu bị động cơ bản"],
    ]);
  });

  it("is only for Operators", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("learner@example.com");
    await core.ensureLearner(userId);

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });

  it("saves a draft's title, level, explanation and examples", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      title: "Thì hiện tại tiếp diễn",
      level: "A1",
      explanation: "Dùng cho việc đang xảy ra.\n\nCông thức: S + am/is/are + V-ing",
      examples: [
        { english: " She **is reading**  a book. ", vietnamese: "Cô ấy đang đọc sách." },
        { english: "They **are playing**.", vietnamese: "" },
      ],
    });

    expect(await operator.getGrammarLesson(id)).toMatchObject({
      title: "Thì hiện tại tiếp diễn",
      explanation: "Dùng cho việc đang xảy ra.\n\nCông thức: S + am/is/are + V-ing",
      examples: [
        { position: 0, english: "She **is reading** a book.", vietnamese: "Cô ấy đang đọc sách.", audioUk: null },
        { position: 1, english: "They **are playing**.", vietnamese: "", audioUs: null },
      ],
    });
  });

  it("saves the Grammar Points a draft teaches, only those of the catalogue", async () => {
    const { operator, id } = await withDraft();
    const points = async () => (await operator.getGrammarLesson(id))!.points;
    expect(await points()).toEqual([]);

    await operator.saveGrammarLesson(id, { ...blank, points: ["first-conditional", "second-conditional"] });
    expect(await points()).toEqual(["first-conditional", "second-conditional"]);

    await expect(operator.saveGrammarLesson(id, { ...blank, points: ["conditional"] })).rejects.toThrow(
      'No Grammar Point "conditional"',
    );
    expect(await points()).toEqual(["first-conditional", "second-conditional"]);
  });

  it("moves a draft whose level changes to the end of its new level", async () => {
    const { operator, id } = await withDraft({ title: "Bài 1", level: "A1" });
    await operator.createGrammarLesson({ title: "Bài 2", level: "A2" });

    await operator.saveGrammarLesson(id, { ...blank, title: "Bài 1", level: "A2" });

    expect((await operator.listGrammarLessons()).map((l) => [l.level, l.title])).toEqual([
      ["A2", "Bài 2"],
      ["A2", "Bài 1"],
    ]);
  });

  it("refuses an example whose bold marks are not paired", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.saveGrammarLesson(id, {
        ...blank,
        examples: [{ english: "She **is reading a book.", vietnamese: "" }],
      }),
    ).rejects.toThrow(new GrammarExampleError([0]));
  });
});

const blank = { title: "Thì hiện tại đơn", level: "A1", explanation: "", examples: [] } as const;

async function withDraft(
  details: GrammarLessonDetails = { title: "Thì hiện tại đơn", level: "A1" },
  wordAudio?: WordAudio,
) {
  const test = await createTestCore({ now, wordAudio });
  const operator = await test.signInOperator();
  const { id } = await operator.createGrammarLesson(details);
  return { ...test, operator, id };
}

describe("Publishing a Grammar Lesson", () => {
  it("makes each example's audio in both accents, said without its bold marks", async () => {
    const { wordAudio, heard } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, { ...complete, examples: [example("She **is reading**.")] });

    expect(await operator.generateGrammarAudio(id)).toEqual({ made: 2, failed: [] });

    const [made] = (await operator.getGrammarLesson(id))!.examples;
    expect([heard(made.audioUk), heard(made.audioUs)]).toEqual(["uk:She is reading.", "us:She is reading."]);
  });

  it("keeps an example's audio while it says the same words, and drops it otherwise", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, { ...complete, examples: [example("I **am** here."), example("Go.")] });
    await operator.generateGrammarAudio(id);

    await operator.saveGrammarLesson(id, {
      ...complete,
      examples: [example("Go now."), example("**I am** here.")],
    });

    const [changed, moved] = (await operator.getGrammarLesson(id))!.examples;
    expect(changed).toMatchObject({ audioUk: null, audioUs: null });
    expect(moved.audioUk).not.toBeNull();
    expect(moved.audioUs).not.toBeNull();
  });

  it("refuses to make audio without TTS", async () => {
    const { operator, id } = await withDraft();

    await expect(operator.generateGrammarAudio(id)).rejects.toThrow(TtsNotConfiguredError);
  });

  it("lists the audio that failed, so the next run makes it", async () => {
    const { wordAudio } = createFakeWordAudio({ fail: (text, accent) => text === "Go." && accent === "us" });
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, { ...complete, examples: [example("Stop."), example("Go.")] });

    expect(await operator.generateGrammarAudio(id)).toEqual({
      made: 3,
      failed: [{ position: 1, accent: "us" }],
    });
  });

  it("refuses a draft while an example is missing audio in either accent", async () => {
    const { wordAudio } = createFakeWordAudio({ fail: (text, accent) => text === "Go." && accent === "uk" });
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, { ...complete, examples: [example("Stop."), example("Go.")] });
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-example", position: 1, missing: ["audioUk"] }],
    });
    expect((await operator.getGrammarLesson(id))!.state).toBe("draft");
  });

  it("lists everything a draft is still missing", async () => {
    const { operator, id } = await withDraft();

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "no-explanation" }, { kind: "no-examples" }, { kind: "few-exercises", fit: 0 }],
    });

    await operator.saveGrammarLesson(id, { ...blank, examples: [{ english: "Go.", vietnamese: "" }] });
    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [
        { kind: "no-explanation" },
        { kind: "incomplete-example", position: 0, missing: ["vietnamese", "audioUk", "audioUs"] },
        { kind: "few-exercises", fit: 0 },
      ],
    });
  });

  it("refuses a draft until it has eight exercises for a first Grammar Run, hard ones not counted", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    const [first, ...rest] = complete.exercises;
    await operator.saveGrammarLesson(id, { ...complete, exercises: [{ ...first, difficulty: 3 }, ...rest] });
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({ published: false, reasons: [{ kind: "few-exercises", fit: 7 }] });

    await operator.saveGrammarLesson(id, { ...complete, exercises: [{ ...first, difficulty: 2 }, ...rest] });
    expect(await operator.publishGrammarLesson(id)).toEqual({ published: true });
  });

  it("publishes a complete draft, whose audio is then no longer made on demand", async () => {
    const { operator, id } = await withPublished();

    expect((await operator.getGrammarLesson(id))!.state).toBe("published");
    await expect(operator.generateGrammarAudio(id)).rejects.toThrow(GrammarLessonNotDraftError);
  });
});

const complete = {
  title: "Thì hiện tại đơn",
  level: "A1",
  explanation: "Dùng cho thói quen.",
  examples: [{ english: "I **drink** tea.", vietnamese: "Tôi uống trà." }],
  exercises: fullBank([]),
} as const;

function example(english: string) {
  return { english, vietnamese: `Dịch: ${english}` };
}

async function withPublished(details?: GrammarLessonDetails & Partial<GrammarLessonInput>) {
  const { wordAudio } = createFakeWordAudio();
  const test = await withDraft(details, wordAudio);
  await test.operator.saveGrammarLesson(test.id, { ...complete, ...details });
  await test.operator.generateGrammarAudio(test.id);
  expect(await test.operator.publishGrammarLesson(test.id)).toEqual({ published: true });
  return test;
}

const notStarted = { status: "not-started", completed: false, known: false, best: null } as const;

describe("Studying grammar", () => {
  it("shows only published lessons, by level up to C2, then in the Operator's order", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { core, signInOperator, signUp } = await createTestCore({ now, wordAudio });
    const operator = await signInOperator();
    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    const publish = async (title: string, level: GrammarLessonDetails["level"]) => {
      const { id } = await operator.createGrammarLesson({ title, level });
      await operator.saveGrammarLesson(id, { ...complete, title, level });
      await operator.generateGrammarAudio(id);
      await operator.publishGrammarLesson(id);
    };
    await publish("Giả định cách", "C2");
    await publish("Câu bị động", "A2");
    await publish("Đảo ngữ", "C1");
    await publish("Thì hiện tại đơn", "A1");
    await operator.createGrammarLesson({ title: "Bản nháp", level: "A1" });
    await publish("Động từ to be", "A1");

    expect(await core.grammarPath(learnerId)).toEqual([
      {
        level: "A1",
        lessons: [
          { slug: "thi-hien-tai-don-a1", title: "Thì hiện tại đơn", summary: "Dùng cho thói quen.", formula: null, ...notStarted },
          { slug: "dong-tu-to-be-a1", title: "Động từ to be", summary: "Dùng cho thói quen.", formula: null, ...notStarted },
        ],
      },
      { level: "A2", lessons: [{ slug: "cau-bi-dong-a2", title: "Câu bị động", summary: "Dùng cho thói quen.", formula: null, ...notStarted }] },
      { level: "C1", lessons: [{ slug: "dao-ngu-c1", title: "Đảo ngữ", summary: "Dùng cho thói quen.", formula: null, ...notStarted }] },
      { level: "C2", lessons: [{ slug: "gia-dinh-cach-c2", title: "Giả định cách", summary: "Dùng cho thói quen.", formula: null, ...notStarted }] },
    ]);
  });

  it("lists the published lessons to a Visitor, who stands nowhere with them", async () => {
    const { core, operator } = await withPublished({ title: "Thì hiện tại đơn", level: "A1" });
    await operator.createGrammarLesson({ title: "Bản nháp", level: "A1" });

    // Exactly this: no status, so a page cannot show progress a Visitor does not have.
    expect(await core.grammarPathForVisitors()).toEqual([
      {
        level: "A1",
        lessons: [{ slug: "thi-hien-tai-don-a1", title: "Thì hiện tại đơn", summary: "Dùng cho thói quen.", formula: null }],
      },
    ]);
  });

  it("leaves a hidden lesson out of a Visitor's path", async () => {
    const { core, operator, id } = await withPublished();
    await operator.hideGrammarLesson(id);
    expect(await core.grammarPathForVisitors()).toEqual([]);
  });

  it("sums a lesson up in the path by the first sentence of its explanation, without its marks", async () => {
    const { core, signUp } = await withPublished({
      title: "Động từ to be",
      level: "A1",
      explanation: "Động từ **to be** nghĩa là \"là, ở\". Nó có ba dạng.\n\nI → **am**",
      examples: [example("I **am** here."), example("She **is** here.")],
    });
    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    const [{ lessons }] = await core.grammarPath(learnerId);
    expect(lessons).toEqual([
      { slug: "dong-tu-to-be-a1", title: "Động từ to be", summary: "Động từ to be nghĩa là \"là, ở\".", formula: null, ...notStarted },
    ]);
  });

  it("opens a published lesson with its bold words, translations and audio", async () => {
    const { core, operator, id } = await withPublished();
    const { slug } = (await operator.getGrammarLesson(id))!;

    const lesson = await core.grammarLesson(slug);

    expect(lesson).toMatchObject({
      slug,
      title: "Thì hiện tại đơn",
      level: "A1",
      explanation: "Dùng cho thói quen.",
      examples: [
        {
          parts: [
            { text: "I ", bold: false },
            { text: "drink", bold: true },
            { text: " tea.", bold: false },
          ],
          vietnamese: "Tôi uống trà.",
        },
      ],
    });
    expect(lesson!.examples[0].audioUk).toMatch(/^https:\/\/audio\.test\/grammar\/uk\//);
    expect(lesson!.examples[0].audioUs).toMatch(/^https:\/\/audio\.test\/grammar\/us\//);
  });

  it("does not open a draft", async () => {
    const { core, operator, id } = await withDraft();
    const { slug } = (await operator.getGrammarLesson(id))!;

    expect(await core.grammarLesson(slug)).toBeNull();
    expect(await core.grammarLesson("khong-co-bai-nay")).toBeNull();
  });
});

describe("Writing a Grammar Lesson's exercises", () => {
  it("saves multiple choice exercises, tidied, in the order given", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      ...blank,
      exercises: [
        choice("She ___ a teacher.", [" is ", "am", "are", "be"], 0, " Chủ ngữ số ít  dùng is. "),
        choice("They ___ here.", ["is", "am", "are", "be"], 2),
      ],
    });

    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "choice",
        prompt: "She ___ a teacher.",
        options: ["is", "am", "are", "be"],
        answer: 0,
        explanation: "Chủ ngữ số ít dùng is.",
      },
      {
        id: expect.any(String),
        position: 1,
        difficulty: 1,
        point: null,
        kind: "choice",
        prompt: "They ___ here.",
        options: ["is", "am", "are", "be"],
        answer: 2,
        explanation: "Giải thích.",
      },
    ]);
  });

  it("refuses an exercise without four options or without exactly one right answer", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.saveGrammarLesson(id, {
        ...blank,
        exercises: [
          choice("Fine.", ["a", "b", "c", "d"], 3),
          choice("Three options.", ["a", "b", "c"], 0),
          choice("No right answer.", ["a", "b", "c", "d"], 4),
          choice("Two alike.", ["is", "Is ", "am", "are"], 0),
        ],
      }),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 1, problem: "option-count" },
        { position: 2, problem: "answer" },
        { position: 3, problem: "same-options" },
      ]),
    );
    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([]);
  });

  it("refuses to publish while an exercise is missing its prompt, an option or its explanation", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, {
      ...complete,
      exercises: [
        choice("She ___ here.", ["is", "am", "are", "be"], 0),
        choice("", ["is", "", "are", "be"], 0, ""),
        ...complete.exercises,
      ],
    });
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-exercise", position: 1, missing: ["prompt", "options", "explanation"] }],
    });
  });

  it("saves gap exercises with their accepted answers, tidied, blanks and repeats left out", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      ...blank,
      exercises: [gap(" She  ___ like coffee. ", [" don't ", "", "do not", "Don't", "do  not"], " Phủ định dùng do not. ")],
    });

    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "gap",
        prompt: "She ___ like coffee.",
        answers: ["don't", "do not"],
        explanation: "Phủ định dùng do not.",
      },
    ]);
  });

  it("refuses a gap exercise without exactly one gap or without an accepted answer", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.saveGrammarLesson(id, {
        ...blank,
        exercises: [
          gap("She ___ here.", ["is"]),
          gap("She is here.", ["is"]),
          gap("She ___ here ___.", ["is"]),
          gap("She ___ here.", ["", "  ", "-"]),
        ],
      }),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 1, problem: "gap-count" },
        { position: 2, problem: "gap-count" },
        { position: 3, problem: "no-answers" },
      ]),
    );
    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([]);
  });

  it("refuses to publish while a gap exercise is missing its explanation", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, { ...complete, exercises: [gap("She ___ here.", ["is"], ""), ...complete.exercises] });
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-exercise", position: 0, missing: ["explanation"] }],
    });
  });

  const correction = (prompt: string, answers: string[], explanation = "Giải thích."): GrammarExerciseInput => ({
    kind: "correction",
    prompt,
    answers,
    explanation,
  });

  it("saves error correction exercises with their accepted sentences, tidied, blanks and repeats left out", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      ...blank,
      exercises: [correction(" She very  tall. ", [" She is very tall. ", "", "she is very tall", "She's really tall."])],
    });

    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "correction",
        prompt: "She very tall.",
        answers: ["She is very tall.", "She's really tall."],
        explanation: "Giải thích.",
      },
    ]);
  });

  it("refuses an error correction exercise without a right sentence, or whose wrong one would be graded right", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.saveGrammarLesson(id, {
        ...blank,
        exercises: [
          correction("She very tall.", ["She is very tall."]),
          correction("She very tall.", ["", " . "]),
          correction("If it rains we stay.", ["We stay if it rains.", "If it rains, we stay."]),
          correction("She's gone to school yesterday.", ["She has gone to school yesterday."]),
        ],
      }),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 1, problem: "no-answers" },
        { position: 2, problem: "prompt-accepted" },
        { position: 3, problem: "prompt-accepted" },
      ]),
    );
    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([]);
  });

  const rewrite = (prompt: string, instruction: string, answers: string[]): GrammarExerciseInput => ({
    kind: "rewrite",
    prompt,
    instruction,
    answers,
    explanation: "Giải thích.",
  });

  it("saves rewriting exercises with their instruction and accepted sentences, tidied", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      ...blank,
      exercises: [rewrite("Study hard  or you will fail.", " Bắt đầu bằng  If. ", ["If you don't study hard, you will fail. ", ""])],
    });

    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "rewrite",
        prompt: "Study hard or you will fail.",
        instruction: "Bắt đầu bằng If.",
        answers: ["If you don't study hard, you will fail."],
        explanation: "Giải thích.",
      },
    ]);
  });

  it("refuses a rewriting exercise without a right sentence, or that takes its first sentence unchanged", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.saveGrammarLesson(id, {
        ...blank,
        exercises: [rewrite("I am tall.", "Dùng not.", []), rewrite("I am tall.", "Viết tắt.", ["I'm tall."])],
      }),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 0, problem: "no-answers" },
        { position: 1, problem: "prompt-accepted" },
      ]),
    );
  });

  it("refuses to publish while a rewriting exercise is missing its prompt or instruction", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, { ...complete, exercises: [rewrite("", " ", ["I am not tall."]), ...complete.exercises] });
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-exercise", position: 0, missing: ["prompt", "instruction"] }],
    });
  });

  it("saves word order exercises with their pieces, end and right orders, tidied, blanks and repeats left out", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      ...blank,
      exercises: [
        order(
          " Hôm qua tôi  đi học. ",
          [" I ", "went", "", "to  school", "yesterday"],
          " . ",
          [
            ["Yesterday", "I", "went", "to school"],
            [],
            [" I", "went", "", "to school", "yesterday"],
            ["yesterday", "i", "WENT", "to   school"],
          ],
        ),
      ],
    });

    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([
      {
        id: expect.any(String),
        position: 0,
        difficulty: 1,
        point: null,
        kind: "order",
        prompt: "Hôm qua tôi đi học.",
        pieces: ["I", "went", "to school", "yesterday"],
        end: ".",
        orders: [
          ["Yesterday", "I", "went", "to school"],
          ["I", "went", "to school", "yesterday"],
        ],
        explanation: "Giải thích.",
      },
    ]);
  });

  it("refuses a word order exercise whose right orders do not use every piece exactly once", async () => {
    const { operator, id } = await withDraft();
    const pieces = ["I", "went", "to school", "yesterday"];

    await expect(
      operator.saveGrammarLesson(id, {
        ...blank,
        exercises: [
          order("Hôm qua tôi đi học.", pieces, ".", [["Yesterday", "I", "went", "to school"]]),
          order("Hôm qua tôi đi học.", pieces, ".", [["I", "went", "to school"]]),
          order("Hôm qua tôi đi học.", pieces, ".", [["I", "went", "to school", "yesterday", "yesterday"]]),
          order("Hôm qua tôi đi học.", pieces, ".", [["I", "go", "to school", "yesterday"]]),
          order("Hôm qua tôi đi học.", pieces, ".", [["I", "went", "to", "school", "yesterday"]]),
          order("Hôm qua tôi đi học.", pieces, ".", [[], [" "]]),
          order("Hôm qua tôi đi học.", ["went", ""], ".", [["went"]]),
          order("Hôm qua tôi đi học.", pieces, "ok", [pieces]),
          order("Hôm qua tôi đi học.", pieces, "", [pieces]),
        ],
      }),
    ).rejects.toThrow(
      new GrammarExerciseError([
        { position: 1, problem: "order-pieces" },
        { position: 2, problem: "order-pieces" },
        { position: 3, problem: "order-pieces" },
        { position: 4, problem: "order-pieces" },
        { position: 5, problem: "no-orders" },
        { position: 6, problem: "piece-count" },
        { position: 7, problem: "end" },
      ]),
    );
    expect((await operator.getGrammarLesson(id))!.exercises).toEqual([]);
  });

  it("refuses to publish while a word order exercise is missing its prompt or explanation", async () => {
    const { wordAudio } = createFakeWordAudio();
    const { operator, id } = await withDraft(undefined, wordAudio);
    await operator.saveGrammarLesson(id, {
      ...complete,
      exercises: [order("", ["I", "am"], ".", [["I", "am"]], ""), ...complete.exercises],
    });
    await operator.generateGrammarAudio(id);

    expect(await operator.publishGrammarLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-exercise", position: 0, missing: ["prompt", "explanation"] }],
    });
  });
});

function choice(prompt: string, options: string[], answer: number, explanation = "Giải thích.") {
  return { kind: "choice", prompt, options, answer, explanation } as const;
}

function gap(prompt: string, answers: string[], explanation = "Giải thích.") {
  return { kind: "gap", prompt, answers, explanation } as const;
}

function order(prompt: string, pieces: string[], end: string, orders: string[][], explanation = "Giải thích.") {
  return { kind: "order", prompt, pieces, end, orders, explanation } as const;
}

describe("The difficulty and Grammar Point of an exercise", () => {
  const exercise = choice("She ___ a teacher.", ["is", "am", "are", "be"], 0);

  it("are saved as given: easy, and the first point the lesson teaches, when left out", async () => {
    const { operator, id } = await withDraft();

    await operator.saveGrammarLesson(id, {
      ...blank,
      points: ["to-be", "articles"],
      exercises: [exercise, { ...exercise, difficulty: 3, point: "articles" }],
    });

    expect((await operator.getGrammarLesson(id))!.exercises.map(({ difficulty, point }) => [difficulty, point])).toEqual([
      [1, "to-be"],
      [3, "articles"],
    ]);
  });

  it("refuses a difficulty other than 1, 2 or 3", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.saveGrammarLesson(id, { ...blank, exercises: [exercise, { ...exercise, difficulty: 4 as 3 }] }),
    ).rejects.toMatchObject({ problems: [{ position: 1, problem: "difficulty" }] });
  });

  it("refuses to stop teaching a point exercises are about, saying which, until they are about another", async () => {
    const { operator, id } = await withDraft();
    const lesson = {
      ...blank,
      points: ["to-be", "articles"],
      exercises: [exercise, { ...exercise, point: "articles" }, exercise, { ...exercise, point: "articles" }],
    };
    await operator.saveGrammarLesson(id, lesson);
    const { exercises } = (await operator.getGrammarLesson(id))!;

    const refused = operator.saveGrammarLesson(id, { ...lesson, points: ["to-be"], exercises });

    await expect(refused).rejects.toThrow(GrammarExercisePointError);
    await expect(refused).rejects.toMatchObject({ untaught: [{ point: "articles", positions: [1, 3] }] });
    expect(await operator.getGrammarLesson(id)).toMatchObject({ points: ["to-be", "articles"], exercises });

    await operator.saveGrammarLesson(id, {
      ...lesson,
      points: ["to-be"],
      exercises: exercises.map((saved) => ({ ...saved, point: "to-be" })),
    });
    expect((await operator.getGrammarLesson(id))!.points).toEqual(["to-be"]);
  });
});
