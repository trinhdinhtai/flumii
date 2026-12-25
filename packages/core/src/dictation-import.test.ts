import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DictationImportValidationError, type ContentFile } from ".";
import { createTestCore } from "./testing";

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
  const test = await createTestCore({ now });
  const operator = await test.signInOperator();
  const stories = (await operator.getDictationCollection("truyen-ngan"))!;
  const lessons = async () => operator.listDictationLessons(stories.id);
  return { ...test, operator, lessons };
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

    expect(await core.importDictationLessons([lessonFile()], `${AUDIO}/`)).toEqual({ created: 1, described: 0, skipped: [] });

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
    expect(await core.importDictationLessons([file], AUDIO)).toEqual({ created: 0, described: 1, skipped: [] });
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
          lessonSlug: null,
        },
        { name: "Thì quá khứ đơn", phrases: ["had"], explanation: "Had là quá khứ của have.", lessonSlug: null },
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

  it("imports the content folder", async () => {
    const { core } = await setUp();
    const dir = path.join(import.meta.dirname, "../../../content", "dictation");
    const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".json"));
    const files = await Promise.all(
      names.map(async (name) => ({ source: name, content: JSON.parse(await readFile(path.join(dir, name), "utf8")) })),
    );

    expect((await core.importDictationLessons(files, AUDIO)).created).toBe(files.length);
  });
});
