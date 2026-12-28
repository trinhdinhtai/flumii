import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DictationImportValidationError, type ContentFile } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-13T08:00:00Z");
const AUDIO = "https://audio.example.com";

/** A Dictation Lesson file of `lines`, with `overrides` on top. */
function lessonFile(overrides: Record<string, unknown> = {}, source = "content/dictation/short-stories/first-snowfall.json"): ContentFile {
  return {
    source,
    content: {
      collection: "truyen-ngan",
      title: "Tuyết đầu mùa",
      level: "A1",
      lines: [
        {
          speaker: "Người kể",
          voice: "female",
          english: "My mom doesn't like the snow.",
          vietnamese: "Mẹ tôi không thích tuyết.",
          audio: "dictation/short-stories/first-snowfall/01.mp3",
          acceptedSpellings: [{ phrase: "mom", spelling: "mum" }],
          pronunciations: [{ word: "doesn't", uk: "ˈdʌznt", us: "ˈdʌzənt" }],
        },
        {
          speaker: "Người kể",
          voice: "female",
          english: "It snowed all day today.",
          vietnamese: "Hôm nay tuyết rơi cả ngày.",
          audio: { uk: "dictation/short-stories/first-snowfall/02-uk.mp3", us: "dictation/short-stories/first-snowfall/02-us.mp3" },
        },
      ],
      ...overrides,
    },
  };
}

/** A line of a Dictation Lesson file saying `english`, with `grammarHighlights` when given. */
function fileLine(english: string, grammarHighlights?: unknown) {
  return {
    speaker: "Người kể",
    voice: "female",
    english,
    vietnamese: "Bản dịch.",
    audio: "dictation/short-stories/line/01.mp3",
    ...(grammarHighlights !== undefined && { grammarHighlights }),
  };
}

async function setUp() {
  const { wordAudio } = createFakeWordAudio();
  /** Runs what `during` is set to before each line is spoken. */
  const speaking: { during?: () => Promise<unknown> } = {};
  const test = await createTestCore({
    now,
    wordAudio: {
      ...wordAudio,
      synthesizer: {
        ...wordAudio.synthesizer,
        speak: async (...args) => {
          await speaking.during?.();
          return wordAudio.synthesizer.speak(...args);
        },
      },
    },
  });
  const operator = await test.signInOperator();
  const stories = (await operator.getDictationCollection("truyen-ngan"))!;
  const lessons = async () => operator.listDictationLessons(stories.id);
  return { ...test, operator, lessons, speaking };
}

/** The problems an import of `files` refuses with. */
async function problemsOf(files: ContentFile[]) {
  const { core, lessons } = await setUp();
  const error = await core.importDictationLessons(files, AUDIO).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(DictationImportValidationError);
  expect(await lessons()).toEqual([]);
  return (error as DictationImportValidationError).problems;
}

describe("Dictation Lesson import", () => {
  it("creates a published lesson whose lines play their audio from the bucket, in both accents", async () => {
    const { core, operator, lessons } = await setUp();

    expect(await core.importDictationLessons([lessonFile()], `${AUDIO}/`)).toEqual({ created: 1, described: 0, filled: 0, unmatched: [], skipped: [] });

    const [summary] = await lessons();
    const lesson = (await operator.getDictationLesson(summary.id))!;
    expect(lesson).toMatchObject({ title: "Tuyết đầu mùa", level: "A1", state: "published", source: "operator" });
    expect(lesson.lines).toMatchObject([
      {
        position: 0,
        speaker: "Người kể",
        english: "My mom doesn't like the snow.",
        acceptedSpellings: [{ phrase: "mom", spelling: "mum" }],
        pronunciations: [{ word: "doesnt", uk: "ˈdʌznt", us: "ˈdʌzənt" }],
        audioUk: `${AUDIO}/dictation/short-stories/first-snowfall/01.mp3`,
        audioUs: `${AUDIO}/dictation/short-stories/first-snowfall/01.mp3`,
      },
      {
        position: 1,
        acceptedSpellings: [],
        pronunciations: [],
        audioUk: `${AUDIO}/dictation/short-stories/first-snowfall/02-uk.mp3`,
        audioUs: `${AUDIO}/dictation/short-stories/first-snowfall/02-us.mp3`,
      },
    ]);
  });

  it("skips a lesson its Collection already has, whatever the case of its title", async () => {
    const { core, lessons } = await setUp();
    await core.importDictationLessons([lessonFile()], AUDIO);

    expect(await core.importDictationLessons([lessonFile({ title: "TUYẾT ĐẦU MÙA" })], AUDIO)).toEqual({
      created: 0,
      described: 0,
      filled: 0,
      unmatched: [],
      skipped: ["truyen-ngan/TUYẾT ĐẦU MÙA"],
    });
    expect(await lessons()).toHaveLength(1);
  });

  it("names the files whose lesson an import would create, keeping one it cannot read for the import to refuse", async () => {
    const { core } = await setUp();
    await core.importDictationLessons([lessonFile()], AUDIO);
    const same = lessonFile({ title: " TUYẾT  ĐẦU MÙA " });
    const other = lessonFile({ title: "Khác" }, "content/dictation/short-stories/other.json");
    const unread: ContentFile = { source: "content/dictation/broken.json", content: { title: "Không có bộ" } };

    expect(await core.dictationLessonFilesToCreate([same, other, unread])).toEqual([other, unread]);
  });

  it("skips a lesson whose title starts with a capital the database's lower() leaves alone, as Đ", async () => {
    const { core, lessons, useCCollationForLessonTitles } = await setUp();
    await useCCollationForLessonTitles();
    await core.importDictationLessons([lessonFile({ title: "Đêm Halloween" })], AUDIO);

    expect(await core.importDictationLessons([lessonFile({ title: "Đêm Halloween" })], AUDIO)).toEqual({
      created: 0,
      described: 0,
      filled: 0,
      unmatched: [],
      skipped: ["truyen-ngan/Đêm Halloween"],
    });
    expect(await lessons()).toHaveLength(1);
  });

  it("gives a lesson it skips the file's description only when it has none", async () => {
    const { core, operator, lessons } = await setUp();
    await core.importDictationLessons([lessonFile()], AUDIO);
    const [{ id }] = await lessons();
    const description = async () => (await operator.getDictationLesson(id))!.description;
    expect(await description()).toBeNull();

    const file = lessonFile({ description: " Một  ngày tuyết rơi. " });
    expect(await core.importDictationLessons([file], AUDIO)).toEqual({ created: 0, described: 1, filled: 0, unmatched: [], skipped: [] });
    expect(await description()).toBe("Một ngày tuyết rơi.");

    await operator.renameDictationLesson(id, { title: "Tuyết đầu mùa", description: "Của Operator." });
    expect(await core.importDictationLessons([file], AUDIO)).toMatchObject({ created: 0, described: 0 });
    expect(await description()).toBe("Của Operator.");
  });

  it("imports nothing when a description is blank or too long", async () => {
    expect(await problemsOf([lessonFile({ description: " " }), lessonFile({ title: "Khác", description: "a".repeat(121) }, "b.json")])).toEqual([
      "content/dictation/short-stories/first-snowfall.json: description: must be text of at most 120 characters, or left out",
      "b.json: description: must be text of at most 120 characters, or left out",
    ]);
  });

  it("imports nothing and names the problem when a Collection does not exist", async () => {
    expect(await problemsOf([lessonFile(), lessonFile({ collection: "short-stories" }, "b.json")])).toEqual([
      'b.json: collection: there is no Dictation Collection "short-stories"',
    ]);
  });

  it("imports nothing into Học qua bài hát, which holds Song Lessons only", async () => {
    expect(await problemsOf([lessonFile({ collection: "hoc-qua-bai-hat" })])).toEqual([
      'content/dictation/short-stories/first-snowfall.json: collection: "hoc-qua-bai-hat" holds Song Lessons only',
    ]);
  });

  it("imports nothing and lists every problem of every file", async () => {
    const problems = await problemsOf([
      lessonFile({ level: "A0", title: " " }),
      lessonFile(
        {
          lines: [
            {
              speaker: "Người kể",
              voice: "child",
              english: "The snow is beautiful.",
              vietnamese: "",
              audio: "https://example.com/03.mp3",
              acceptedSpellings: [{ phrase: "snowy", spelling: "snow" }],
            },
          ],
        },
        "b.json",
      ),
    ]);

    expect(problems).toEqual([
      "content/dictation/short-stories/first-snowfall.json: title: must not be blank",
      "content/dictation/short-stories/first-snowfall.json: level: must be one of A1, A2, B1, B2, C1, C2",
      "b.json: lines[0].vietnamese: must not be blank",
      "b.json: lines[0].voice: must be one of female, male",
      'b.json: lines[0].audio: must be the key of an MP3 in the audio bucket, or { "uk": key, "us": key }',
    ]);
  });

  it("refuses an accepted spelling whose phrase is not in its line", async () => {
    const file = lessonFile();
    const [first] = (file.content as { lines: Record<string, unknown>[] }).lines;
    first.acceptedSpellings = [{ phrase: "dad", spelling: "father" }];

    expect(await problemsOf([file])).toEqual([
      `${file.source}: lines[0]: the accepted spelling's phrase "dad" is not in the line`,
    ]);
  });

  it("refuses a pronunciation of a word the line does not have, or with an accent left blank", async () => {
    const file = lessonFile();
    const [first] = (file.content as { lines: Record<string, unknown>[] }).lines;
    first.pronunciations = [{ word: "rain", uk: "reɪn", us: "reɪn" }];
    const blank = lessonFile({}, "b.json");
    (blank.content as { lines: Record<string, unknown>[] }).lines[1].pronunciations = [{ word: "snowed", uk: "snəʊd", us: " " }];

    expect(await problemsOf([file, blank])).toEqual([
      `${file.source}: lines[0].pronunciations: "rain" is not a word of the line`,
      "b.json: lines[1].pronunciations: must be a list of { word, uk, us }, none blank",
    ]);
  });

  it("creates a lesson with its Grammar Highlights, which a Learner opens it with", async () => {
    const { core, signUp, lessons } = await setUp();
    const file = lessonFile({
      lines: [
        fileLine("If I had time, I would go.", [
          { point: "second-conditional", phrases: ["if I had", "I would"], explanation: " Chuyện  không có thật. " },
          { point: "past-simple", phrases: ["had"], explanation: "Had là quá khứ của have." },
        ]),
        fileLine("It is cold."),
      ],
    });

    await core.importDictationLessons([file], AUDIO);

    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    const [{ id }] = await lessons();
    const opened = (await core.openDictationLesson(learnerId, id))!;
    expect(opened.lines.map(({ grammar }) => grammar)).toEqual([
      [
        {
          name: "Câu điều kiện loại 2",
          phrases: ["if I had", "I would"],
          explanation: "Chuyện không có thật.",
          lesson: null,
        },
        { name: "Thì quá khứ đơn", phrases: ["had"], explanation: "Had là quá khứ của have.", lesson: null },
      ],
      [],
    ]);
  });

  it("imports nothing and lists every wrong Grammar Highlight", async () => {
    const good = { point: "to-be", phrases: ["is"], explanation: "Vì chủ ngữ là it." };
    const file = lessonFile({
      lines: [
        fileLine("The snow is cold.", [{ ...good, phrases: ["sno"] }, { ...good, phrases: ["cold", "is", "rain"] }]),
        fileLine("It is cold.", [{ point: "du-bao", phrases: ["is"], explanation: " " }]),
        fileLine("It is cold.", [{ ...good, phrases: [] }]),
        fileLine("It is cold.", [good, { ...good, point: "articles" }, { ...good, point: "can" }]),
        fileLine("It is cold.", "to-be"),
        fileLine("It is cold.", [{ point: "to-be", phrases: ["is"] }, { ...good, point: "du-bao" }]),
      ],
    });

    expect(await problemsOf([file])).toEqual([
      `${file.source}: lines[0].grammarHighlights[0].phrases: "sno" is not whole words of the line, in order`,
      `${file.source}: lines[0].grammarHighlights[1].phrases: "is" is not whole words of the line, in order`,
      `${file.source}: lines[0].grammarHighlights[1].phrases: "rain" is not whole words of the line, in order`,
      `${file.source}: lines[1].grammarHighlights[0].point: there is no Grammar Point "du-bao"`,
      `${file.source}: lines[1].grammarHighlights[0].explanation: must not be blank`,
      `${file.source}: lines[2].grammarHighlights[0].phrases: must be a list of at least one phrase of the line`,
      `${file.source}: lines[3].grammarHighlights: a line has at most 2`,
      `${file.source}: lines[4].grammarHighlights: must be a list of { point, phrases, explanation }`,
      `${file.source}: lines[5].grammarHighlights[0]: must be { point, phrases, explanation }`,
      `${file.source}: lines[5].grammarHighlights[1].point: there is no Grammar Point "du-bao"`,
      `${file.source}: lines: the Grammar Point "to-be" is explained 4 times, at most 2 in a lesson`,
    ]);
  });

  it("refuses two files for one lesson", async () => {
    expect(await problemsOf([lessonFile(), lessonFile({}, "b.json")])).toEqual([
      'b.json: title: "Tuyết đầu mùa" is already used in truyen-ngan by content/dictation/short-stories/first-snowfall.json',
    ]);
  });

  // All the real content: longer than other tests on a busy machine.
  it("imports the content folder", { timeout: 120_000 }, async () => {
    const { core } = await setUp();
    const dir = path.join(import.meta.dirname, "../../../content", "dictation");
    const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".json"));
    const files = await Promise.all(
      names.map(async (name) => ({ source: name, content: JSON.parse(await readFile(path.join(dir, name), "utf8")) })),
    );

    expect((await core.importDictationLessons(files, AUDIO)).created).toBe(files.length);
  });
});

/** A Grammar Highlight of a file. */
const past = (phrase: string) => ({ point: "past-simple", phrases: [phrase], explanation: "Chuyện đã xảy ra." });

/**
 * A lesson saying "It snowed.", "We played." and "They left." imported
 * before its file had Grammar Highlights, with a Learner to open it.
 */
async function withLessonToFill() {
  const test = await setUp();
  const { core, operator, lessons } = test;
  const ENGLISH = ["It snowed.", "We played.", "They left."];
  /** The lesson's file, with the Grammar Highlights `highlights` gives each line by its English. */
  const file = (highlights: Record<string, unknown[]> = {}) =>
    lessonFile({ lines: ENGLISH.map((english) => fileLine(english, highlights[english])) });
  await core.importDictationLessons([file()], AUDIO);
  const [{ id }] = await lessons();
  const learnerId = (await core.ensureLearner(await test.signUp("learner@example.com"))).id;
  /** The phrases of the Grammar Highlights each line has, as a Learner opens the lesson. */
  const phrases = async () =>
    (await core.openDictationLesson(learnerId, id))!.lines.map((line) => line.grammar.flatMap((g) => g.phrases));
  const run = (highlights?: Record<string, unknown[]>) => core.importDictationLessons([file(highlights)], AUDIO);
  /** Gives the line at `position` new English, as an Operator, its audio kept. */
  const edit = async (position: number, english: string) => {
    const line = (await operator.getDictationLesson(id))!.lines[position];
    await operator.editDictationLine(id, position, { ...line, voice: "female", english });
  };
  return { ...test, id, learnerId, phrases, run, edit };
}

const NOTHING = { created: 0, described: 0, filled: 0, unmatched: [], skipped: ["truyen-ngan/Tuyết đầu mùa"] };

describe("Filling in the Grammar Highlights of a lesson already there", () => {
  it("gives them to a lesson never filled, once", async () => {
    const { phrases, run } = await withLessonToFill();

    expect(await run({ "It snowed.": [past("snowed")], "They left.": [past("left")] })).toEqual({
      ...NOTHING,
      filled: 1,
      skipped: [],
    });
    expect(await phrases()).toEqual([["snowed"], [], ["left"]]);

    expect(await run({ "We played.": [past("played")] })).toEqual(NOTHING);
    expect(await phrases()).toEqual([["snowed"], [], ["left"]]);
  });

  it("does not count a lesson as filled while its file has none, so a later run fills it", async () => {
    const { phrases, run } = await withLessonToFill();
    expect(await run()).toEqual(NOTHING);

    expect((await run({ "It snowed.": [past("snowed")] })).filled).toBe(1);
    expect(await phrases()).toEqual([["snowed"], [], []]);
  });

  it("changes nothing else of the lesson, and keeps the Learner's run and Line Notes", async () => {
    const { core, operator, id, learnerId, run } = await withLessonToFill();
    await core.saveDictationLine(learnerId, { lessonId: id, run: 1, position: 0 }, { outcome: "answer-seen" });
    await core.saveDictationLineNote(learnerId, { lessonId: id, position: 0 }, "snowed, không phải snow");
    const lesson = (await operator.getDictationLesson(id))!;
    const opened = (await core.openDictationLesson(learnerId, id))!;

    await run({ "It snowed.": [past("snowed")] });

    const [first, ...rest] = lesson.lines;
    expect(await operator.getDictationLesson(id)).toEqual({
      ...lesson,
      lines: [{ ...first, grammarHighlights: [past("snowed")] }, ...rest],
    });
    const after = (await core.openDictationLesson(learnerId, id))!;
    expect(after.lines[0].grammar).toHaveLength(1);
    expect({ ...after, lines: after.lines.map((line) => ({ ...line, grammar: [] })) }).toEqual(opened);
  });

  it("passes over the lines whose English is no longer the file's, and says which", async () => {
    const { phrases, run, edit } = await withLessonToFill();
    await edit(0, "It snowed again.");

    const summary = await run({ "It snowed.": [past("snowed")], "They left.": [past("left")] });

    expect(summary).toMatchObject({ filled: 1, unmatched: [{ lesson: "truyen-ngan/Tuyết đầu mùa", lines: ["It snowed."] }] });
    expect(await phrases()).toEqual([[], [], ["left"]]);
  });

  it("does not count a lesson as filled when none of its lines matches", async () => {
    const { phrases, run, edit } = await withLessonToFill();
    await edit(0, "It snowed again.");

    expect(await run({ "It snowed.": [past("snowed")] })).toEqual({
      ...NOTHING,
      unmatched: [{ lesson: "truyen-ngan/Tuyết đầu mùa", lines: ["It snowed."] }],
    });

    expect((await run({ "They left.": [past("left")] })).filled).toBe(1);
    expect(await phrases()).toEqual([[], [], ["left"]]);
  });

  it("does not bring back Grammar Highlights an Operator's change took away, even all of them", async () => {
    const { phrases, run, edit } = await withLessonToFill();
    const highlights = { "It snowed.": [past("snowed")] };
    await run(highlights);
    await edit(0, "It rained.");
    await edit(0, "It snowed.");
    expect(await phrases()).toEqual([[], [], []]);

    expect(await run(highlights)).toEqual(NOTHING);
    expect(await phrases()).toEqual([[], [], []]);
  });

  it("keeps those given while an Operator's new voice for the line is being made", async () => {
    const { operator, id, phrases, run, speaking } = await withLessonToFill();
    const line = (await operator.getDictationLesson(id))!.lines[0];
    speaking.during = async () => {
      speaking.during = undefined;
      await run({ "It snowed.": [past("snowed")] });
    };

    await operator.editDictationLine(id, 0, { ...line, voice: "male" });

    expect((await operator.getDictationLesson(id))!.lines[0].voice).toBe("male");
    expect(await phrases()).toEqual([["snowed"], [], []]);
  });

  it("counts a lesson created with its Grammar Highlights as filled", async () => {
    const { core, lessons, operator } = await setUp();
    const file = lessonFile({ lines: [fileLine("It snowed.", [past("snowed")])] });
    await core.importDictationLessons([file], AUDIO);
    const [{ id }] = await lessons();
    const line = (await operator.getDictationLesson(id))!.lines[0];
    for (const english of ["It rained.", "It snowed."]) {
      await operator.editDictationLine(id, 0, { ...line, voice: "female", english });
    }

    expect(await core.importDictationLessons([file], AUDIO)).toEqual(NOTHING);
  });

  it("counts a lesson an Operator gave a Grammar Highlight as filled", async () => {
    const { phrases, run, forgetGrammarFill } = await withLessonToFill();
    await run({ "It snowed.": [past("snowed")] });
    // As if it had come from an Operator, not from a file.
    await forgetGrammarFill();

    expect(await run({ "They left.": [past("left")] })).toEqual(NOTHING);
    expect(await phrases()).toEqual([["snowed"], [], []]);
  });

  it("gives each of two lines saying the same its own", async () => {
    const { core, lessons, signUp } = await setUp();
    const file = (highlights?: unknown) =>
      lessonFile({ lines: [fileLine("Yes, it is."), fileLine("Good."), fileLine("Yes, it is.", highlights)] });
    await core.importDictationLessons([file()], AUDIO);

    await core.importDictationLessons([file([{ point: "to-be", phrases: ["is"], explanation: "Số ít." }])], AUDIO);

    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    const opened = (await core.openDictationLesson(learnerId, (await lessons())[0].id))!;
    expect(opened.lines.map(({ grammar }) => grammar.length)).toEqual([0, 0, 1]);
  });

  it("keeps to the line in the same place when another saying the same was changed", async () => {
    const { core, lessons, operator, signUp } = await setUp();
    const file = (highlights?: unknown) =>
      lessonFile({ lines: [fileLine("Yes, it is."), fileLine("Good."), fileLine("Yes, it is.", highlights)] });
    await core.importDictationLessons([file()], AUDIO);
    const [{ id }] = await lessons();
    const line = (await operator.getDictationLesson(id))!.lines[0];
    await operator.editDictationLine(id, 0, { ...line, voice: "female", english: "Yes." });

    const summary = await core.importDictationLessons(
      [file([{ point: "to-be", phrases: ["is"], explanation: "Số ít." }])],
      AUDIO,
    );

    expect(summary).toMatchObject({ filled: 1, unmatched: [] });
    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    const opened = (await core.openDictationLesson(learnerId, id))!;
    expect(opened.lines.map(({ grammar }) => grammar.length)).toEqual([0, 0, 1]);
  });

  it("fills a lesson it also gives a description", async () => {
    const { core } = await setUp();
    const lines = [fileLine("It snowed.")];
    await core.importDictationLessons([lessonFile({ lines })], AUDIO);

    const filled = lessonFile({ description: "Ngày tuyết rơi.", lines: [fileLine("It snowed.", [past("snowed")])] });

    expect(await core.importDictationLessons([filled], AUDIO)).toEqual({ ...NOTHING, described: 1, filled: 1, skipped: [] });
  });
});
