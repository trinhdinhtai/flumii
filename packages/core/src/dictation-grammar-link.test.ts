import { describe, expect, it } from "vitest";
import type { GrammarExerciseInput, GrammarLevel } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-25T08:00:00Z");

/** A Dictation Lesson at B1 whose one line has a Grammar Highlight for each of `points`, and its Learner. */
async function setUp(points: string[] = ["passive-voice"]) {
  const { core, signInOperator, signUp } = await createTestCore({ now, wordAudio: createFakeWordAudio().wordAudio });
  const operator = await signInOperator();
  const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
  const line = {
    speaker: "Người kể",
    voice: "female",
    english: "It was built.",
    vietnamese: "Nó đã được xây.",
    audio: "line/01.mp3",
    grammarHighlights: points.map((point) => ({ point, phrases: ["was built"], explanation: "Vì vậy." })),
  };
  const content = { collection: "truyen-ngan", title: "Cây cầu", level: "B1", lines: [line] };
  await core.importDictationLessons([{ source: "a.json", content }], "https://audio.example.com");
  const stories = (await operator.getDictationCollection("truyen-ngan"))!;
  const [{ id }] = await operator.listDictationLessons(stories.id);

  /** Writes a Grammar Lesson at `level` that teaches `taught`, and publishes it unless told not to. */
  async function teach(level: GrammarLevel, { title = "Bị động", taught = ["passive-voice"], publish = true, exercises = [] as GrammarExerciseInput[] } = {}) {
    const lesson = await operator.createGrammarLesson({ title, level });
    await operator.saveGrammarLesson(lesson.id, {
      title,
      level,
      points: taught,
      explanation: "Giải thích.",
      examples: [{ english: "It **was built**.", vietnamese: "Nó đã được xây." }],
      exercises,
    });
    await operator.generateGrammarAudio(lesson.id);
    if (publish) expect(await operator.publishGrammarLesson(lesson.id)).toEqual({ published: true });
    return lesson.id;
  }

  /** The Grammar Lesson each Grammar Highlight of the line leads to. */
  const lessons = async () =>
    (await core.openDictationLesson(learnerId, id))!.lines[0].grammar.map(({ lesson }) => lesson);
  const links = async () => (await lessons()).map((lesson) => lesson?.slug ?? null);

  return { operator, teach, lessons, links };
}

describe("The Grammar Lesson a Grammar Highlight leads to", () => {
  it.each<{ levels: GrammarLevel[]; slug: string; why: string }>([
    { levels: ["A1", "A2", "B2"], slug: "bi-dong-a2", why: "the highest below the Dictation Lesson's level" },
    { levels: ["B2", "B1", "A2"], slug: "bi-dong-b1", why: "the one at the Dictation Lesson's level" },
    { levels: ["C2", "B2", "C1"], slug: "bi-dong-b2", why: "the lowest when every one is above" },
  ])("is $why", async ({ levels, slug }) => {
    const { teach, links } = await setUp();
    for (const level of levels) await teach(level);

    expect(await links()).toEqual([slug]);
  });

  it("is the first in the Operator's order of two at one level", async () => {
    const { operator, teach, links } = await setUp();
    await teach("B1");
    const second = await teach("B1", { title: "Bị động nâng cao" });
    expect(await links()).toEqual(["bi-dong-b1"]);

    await operator.moveGrammarLesson(second, "up");
    expect(await links()).toEqual(["bi-dong-nang-cao-b1"]);
  });

  it("is none while no published one teaches its Grammar Point, and comes once one does", async () => {
    const { operator, teach, links } = await setUp();
    await teach("B1", { title: "Mạo từ", taught: ["articles"] });
    expect(await links()).toEqual([null]);
    const id = await teach("B1", { publish: false });
    expect(await links()).toEqual([null]);

    await operator.publishGrammarLesson(id);
    expect(await links()).toEqual(["bi-dong-b1"]);

    await operator.hideGrammarLesson(id);
    expect(await links()).toEqual([null]);
  });

  it("is found for each Grammar Point on its own, one lesson teaching several", async () => {
    const { teach, links } = await setUp(["passive-voice", "past-simple"]);
    await teach("A2", { title: "Quá khứ và bị động", taught: ["past-simple", "passive-voice"] });
    expect(await links()).toEqual(["qua-khu-va-bi-dong-a2", "qua-khu-va-bi-dong-a2"]);

    await teach("B1");
    expect(await links()).toEqual(["bi-dong-b1", "qua-khu-va-bi-dong-a2"]);
  });

  it("tells whether it has exercises to do", async () => {
    const { teach, lessons } = await setUp(["passive-voice", "past-simple"]);
    const exercise: GrammarExerciseInput = { kind: "gap", prompt: "It ___ built.", answers: ["was"], explanation: "Số ít." };
    await teach("B1", { exercises: [exercise, { ...exercise, prompt: "The house ___ built." }] });
    await teach("B1", { title: "Quá khứ đơn", taught: ["past-simple"] });

    expect(await lessons()).toEqual([
      { slug: "bi-dong-b1", hasExercises: true },
      { slug: "qua-khu-don-b1", hasExercises: false },
    ]);
  });
});
