import { describe, expect, it } from "vitest";
import { GrammarImportValidationError, type ContentFile, type WordAudio } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-17T08:00:00Z");

/** A Grammar Lesson file, with `overrides` on top. */
function lessonFile(overrides: Record<string, unknown> = {}, source = "content/grammar/a1/01-verb-to-be.json"): ContentFile {
  return {
    source,
    content: {
      title: "Động từ to be",
      level: "A1",
      explanation: "Dùng **am/is/are** để nói ai đó là gì.\n\n\n\nI am, you are, she is.",
      examples: [
        { english: " She **is**  a teacher. ", vietnamese: "Cô ấy là giáo viên." },
        { english: "They **are** students.", vietnamese: "Họ là học sinh." },
      ],
      ...overrides,
    },
  };
}

async function setUp(wordAudio?: WordAudio) {
  const test = await createTestCore({ now, wordAudio });
  const operator = await test.signInOperator();
  return { ...test, operator, lessons: () => operator.listGrammarLessons() };
}

/** The problems an import of `files` refuses with. */
async function problemsOf(files: ContentFile[]) {
  const { core, lessons } = await setUp();
  const error = await core.importGrammarLessons(files).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(GrammarImportValidationError);
  expect(await lessons()).toEqual([]);
  return (error as GrammarImportValidationError).problems;
}

describe("Grammar Lesson import", () => {
  it("creates a lesson, makes its audio in both accents and publishes it", async () => {
    const { wordAudio, heard } = createFakeWordAudio();
    const { core, operator, lessons } = await setUp(wordAudio);

    expect(await core.importGrammarLessons([lessonFile()])).toEqual({ created: 1, published: 1, drafts: [], skipped: [] });

    const [summary] = await lessons();
    const lesson = (await operator.getGrammarLesson(summary.id))!;
    expect(lesson).toMatchObject({
      slug: "dong-tu-to-be-a1",
      title: "Động từ to be",
      level: "A1",
      state: "published",
      explanation: "Dùng **am/is/are** để nói ai đó là gì.\n\nI am, you are, she is.",
    });
    expect(lesson.examples).toMatchObject([
      { position: 0, english: "She **is** a teacher.", vietnamese: "Cô ấy là giáo viên." },
      { position: 1, english: "They **are** students." },
    ]);
    expect([heard(lesson.examples[0].audioUk), heard(lesson.examples[0].audioUs)]).toEqual([
      "uk:She is a teacher.",
      "us:She is a teacher.",
    ]);
  });

  it("puts lessons at the end of their level, in the order of the files", async () => {
    const { core, operator, lessons } = await setUp(createFakeWordAudio().wordAudio);
    await operator.createGrammarLesson({ title: "Đại từ nhân xưng", level: "A1" });

    await core.importGrammarLessons([
      lessonFile({ title: "Thì hiện tại đơn" }, "content/grammar/a1/02.json"),
      lessonFile({ title: "Câu bị động cơ bản", level: "A2" }, "content/grammar/a2/01.json"),
      lessonFile({}, "content/grammar/a1/03.json"),
    ]);

    expect((await lessons()).map((l) => [l.level, l.title])).toEqual([
      ["A1", "Đại từ nhân xưng"],
      ["A1", "Thì hiện tại đơn"],
      ["A1", "Động từ to be"],
      ["A2", "Câu bị động cơ bản"],
    ]);
  });

  it("skips a lesson its level already has, whatever the case, so edits in the app are kept", async () => {
    const { core, operator, lessons } = await setUp(createFakeWordAudio().wordAudio);
    await core.importGrammarLessons([lessonFile()]);

    const summary = await core.importGrammarLessons([
      lessonFile({ title: "ĐỘNG TỪ TO BE", explanation: "Khác." }),
      lessonFile({ level: "A2" }, "content/grammar/a2/01.json"),
    ]);

    expect(summary).toEqual({ created: 1, published: 1, drafts: [], skipped: ["A1/ĐỘNG TỪ TO BE"] });
    const [a1] = await lessons();
    expect((await operator.getGrammarLesson(a1.id))!.explanation).not.toBe("Khác.");
  });

  it("leaves a lesson a draft when its audio fails, or when there is no TTS", async () => {
    const failing = createFakeWordAudio({ fail: (text) => text.startsWith("They") });
    const { core, lessons } = await setUp(failing.wordAudio);
    expect(await core.importGrammarLessons([lessonFile()])).toMatchObject({ published: 0, drafts: ["A1/Động từ to be"] });
    expect((await lessons()).map((l) => l.state)).toEqual(["draft"]);

    const silent = await setUp();
    expect(await silent.core.importGrammarLessons([lessonFile()])).toMatchObject({ created: 1, drafts: ["A1/Động từ to be"] });
    expect((await silent.lessons()).map((l) => l.state)).toEqual(["draft"]);
  });

  it("imports nothing and lists every problem when any file is wrong", async () => {
    const problems = await problemsOf([
      lessonFile(),
      lessonFile({ title: " ", level: "D1", explanation: "" }, "content/grammar/bad.json"),
      lessonFile({ examples: [] }, "content/grammar/empty.json"),
      lessonFile(
        { title: "Khác", examples: [{ english: "She **is a teacher.", vietnamese: "x" }, { english: "Hi.", vietnamese: " " }, "x"] },
        "content/grammar/examples.json",
      ),
      lessonFile({ title: "Bài tập", exercises: [] }, "content/grammar/exercises.json"),
      { source: "content/grammar/list.json", content: [] },
    ]);

    expect(problems).toEqual([
      "content/grammar/bad.json: title: must not be blank",
      "content/grammar/bad.json: level: must be one of A1, A2, B1, B2, C1",
      "content/grammar/bad.json: explanation: must not be blank",
      "content/grammar/empty.json: examples: must be a list of at least one example",
      "content/grammar/examples.json: examples[1].vietnamese: must not be blank",
      "content/grammar/examples.json: examples[2]: must be an object",
      "content/grammar/exercises.json: exercises: Grammar Exercises cannot be imported yet",
      "content/grammar/list.json: must be an object",
    ]);
  });

  it("refuses unpaired bold marks, and two files for one lesson", async () => {
    const problems = await problemsOf([
      lessonFile({ examples: [{ english: "She **is a teacher.", vietnamese: "Cô ấy là giáo viên." }] }, "content/grammar/a.json"),
      lessonFile({ title: "Thì hiện tại đơn" }, "content/grammar/b.json"),
      lessonFile({ title: "thì hiện tại đơn" }, "content/grammar/c.json"),
    ]);

    expect(problems).toEqual([
      "content/grammar/a.json: examples[0].english: has ** marks that are not paired",
      'content/grammar/c.json: title: "thì hiện tại đơn" is already used at A1 by content/grammar/b.json',
    ]);
  });
});
