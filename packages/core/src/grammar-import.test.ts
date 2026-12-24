import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GrammarImportValidationError, type ContentFile } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-17T08:00:00Z");

/** A Grammar Lesson file, with `overrides` on top. */
function lessonFile(overrides: Record<string, unknown> = {}, source = "content/grammar/a1/01-to-be.json"): ContentFile {
  return {
    source,
    content: {
      title: "Động từ to be",
      level: "A1",
      points: ["to-be"],
      explanation: "Động từ **to be** có ba dạng: am, is, are.\n\nDùng am với I.",
      examples: [
        { english: "I **am** a student.", vietnamese: "Tôi là học sinh." },
        { english: "She **is** happy.", vietnamese: "Cô ấy vui." },
      ],
      ...overrides,
    },
  };
}

async function setUp({ fail }: { fail?: (text: string) => boolean } = {}) {
  const audio = createFakeWordAudio({ fail });
  const test = await createTestCore({ now, wordAudio: audio.wordAudio });
  const operator = await test.signInOperator();
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  return { ...test, ...audio, operator, learnerId };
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
      published: ["A1/Động từ to be", "A1/Mạo từ a, an"],
      givenPoints: [],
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
    expect(second).toEqual({ created: [], published: ["A1/Động từ to be"], givenPoints: [], unpublished: [] });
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

  it("creates a lesson with the Grammar Points its file gives", async () => {
    const { core, operator } = await setUp();

    await core.importGrammarLessons([lessonFile({ points: ["to-be", "present-simple"] })]);

    const [{ id }] = await operator.listGrammarLessons();
    expect((await operator.getGrammarLesson(id))!.points).toEqual(["to-be", "present-simple"]);
  });

  it("imports nothing when a file gives no Grammar Point, or one the catalogue does not have", async () => {
    const { core, operator } = await setUp();

    const error = await core
      .importGrammarLessons([
        lessonFile(),
        lessonFile({ title: "Bài 1", points: ["to-be", "tobe", 7] }, "content/grammar/unknown.json"),
        lessonFile({ title: "Bài 2", points: [] }, "content/grammar/empty.json"),
        lessonFile({ title: "Bài 3", points: undefined }, "content/grammar/none.json"),
      ])
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(GrammarImportValidationError);
    expect((error as GrammarImportValidationError).problems).toEqual([
      'content/grammar/unknown.json: points[1]: no Grammar Point "tobe" in packages/core/src/grammar-point.ts',
      "content/grammar/unknown.json: points[2]: no Grammar Point 7 in packages/core/src/grammar-point.ts",
      "content/grammar/empty.json: points: must be a list of at least one Grammar Point",
      "content/grammar/none.json: points: must be a list of at least one Grammar Point",
    ]);
    expect(await operator.listGrammarLessons()).toEqual([]);
  });

  it("gives a lesson already there its Grammar Points when it has none, and changes nothing else", async () => {
    const { core, operator } = await setUp();
    await core.importGrammarLessons([lessonFile()]);
    const [{ id }] = await operator.listGrammarLessons();
    // As a lesson from before Grammar Points, since edited by an Operator.
    const { title, level, examples } = (await operator.getGrammarLesson(id))!;
    await operator.saveGrammarLesson(id, { title, level, examples, explanation: "Operator đã sửa." });
    const before = (await operator.getGrammarLesson(id))!;
    expect(before.points).toEqual([]);

    const summary = await core.importGrammarLessons([lessonFile()]);

    expect(summary).toEqual({ created: [], published: [], givenPoints: ["A1/Động từ to be"], unpublished: [] });
    expect(await operator.getGrammarLesson(id)).toEqual({ ...before, points: ["to-be"] });
  });

  it("gives a hidden lesson its Grammar Points and keeps it hidden", async () => {
    const { core, operator } = await setUp();
    await core.importGrammarLessons([lessonFile()]);
    const [{ id }] = await operator.listGrammarLessons();
    const lesson = (await operator.getGrammarLesson(id))!;
    await operator.saveGrammarLesson(id, { ...lesson, points: [] });
    await operator.hideGrammarLesson(id);

    await core.importGrammarLessons([lessonFile()]);

    expect(await operator.getGrammarLesson(id)).toMatchObject({ state: "hidden", points: ["to-be"] });
  });

  it("keeps the Grammar Points an Operator chose", async () => {
    const { core, operator } = await setUp();
    await core.importGrammarLessons([lessonFile()]);
    const [{ id }] = await operator.listGrammarLessons();
    const lesson = (await operator.getGrammarLesson(id))!;
    await operator.saveGrammarLesson(id, { ...lesson, points: ["present-simple"] });

    const summary = await core.importGrammarLessons([lessonFile()]);

    expect(summary.givenPoints).toEqual([]);
    expect((await operator.getGrammarLesson(id))!.points).toEqual(["present-simple"]);
  });

  it("publishes every lesson in content/grammar", async () => {
    const { core } = await setUp();
    const dir = path.join(import.meta.dirname, "../../../content", "grammar");
    const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".json")).sort();
    const files = await Promise.all(
      names.map(async (name) => ({ source: name, content: JSON.parse(await readFile(path.join(dir, name), "utf8")) })),
    );

    const summary = await core.importGrammarLessons(files);
    expect(summary.unpublished).toEqual([]);
    expect(summary.published).toHaveLength(files.length);
  });
});
