import { describe, expect, it } from "vitest";
import { AiNotConfiguredError, DictationLessonCountError } from ".";
import { createFakeDictationWriter, createTestCore, fakeDictationLesson } from "./testing";

const now = new Date("2026-12-10T08:00:00Z");

describe("Drafting Dictation Lessons with AI", () => {
  it("estimates a run's cost and lines without asking AI for anything", async () => {
    const { operator, writer, collection } = await withWriter();

    expect(
      await operator.estimateDictationBatch({
        collectionId: collection("hoi-thoai").id,
        level: "A2",
        count: 3,
      }),
    ).toEqual({ count: 3, lines: { min: 30, max: 60 }, costUsd: 0.06 });
    expect(writer.calls).toEqual([]);
  });

  it.each([0, 6, 2.5])("refuses a run of %j Dictation Lessons", async (count) => {
    const { operator, writer, collection } = await withWriter();
    const batch = { collectionId: collection("toeic").id, level: "B1", count } as const;

    await expect(operator.estimateDictationBatch(batch)).rejects.toThrow(DictationLessonCountError);
    await expect(operator.generateDictationLessons(batch)).rejects.toThrow(DictationLessonCountError);
    expect(writer.calls).toEqual([]);
  });

  it("refuses to draft Dictation Lessons when no AI is set up", async () => {
    const test = await createTestCore({ now });
    const operator = await test.signInOperator();
    const [collection] = await operator.listDictationCollections();
    const batch = { collectionId: collection.id, level: "B1", count: 1 } as const;

    expect(operator.canGenerateDictationLessons).toBe(false);
    await expect(operator.estimateDictationBatch(batch)).rejects.toThrow(AiNotConfiguredError);
    await expect(operator.generateDictationLessons(batch)).rejects.toThrow(AiNotConfiguredError);
  });

  it("drafts Dictation Lessons in the chosen Collection and level, written by AI", async () => {
    const { operator, collection } = await withWriter();
    const conversations = collection("hoi-thoai");

    const run = await operator.generateDictationLessons({
      collectionId: conversations.id,
      level: "A2",
      count: 2,
    });

    expect(run).toEqual({
      created: [expect.any(String), expect.any(String)],
      missing: 0,
      costUsd: 0.041,
    });
    const lesson = await operator.getDictationLesson(run.created[0]);
    expect(lesson).toMatchObject({
      title: "Tình huống 1",
      level: "A2",
      state: "draft",
      source: "ai",
      collection: { id: conversations.id },
    });
    expect(lesson!.lines).toHaveLength(10);
    expect(lesson!.lines[1]).toEqual({
      id: expect.any(String),
      position: 1,
      speaker: "Ben",
      voice: "male",
      english: "Line 2 of Tình huống 1.",
      vietnamese: "Câu 2 của Tình huống 1.",
      acceptedSpellings: [],
      pronunciations: [],
      grammarHighlights: [],
      audioUk: null,
      audioUs: null,
      startMs: null,
    });
    // Drafted at the same moment, they come in either order.
    expect(await operator.listDictationLessons(conversations.id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "Tình huống 1", state: "draft", source: "ai", lineCount: 10 }),
        expect.objectContaining({ title: "Tình huống 2", state: "draft", source: "ai", lineCount: 10 }),
      ]),
    );
  });

  it.each([
    ["A1", { min: 3, max: 8 }],
    ["A2", { min: 3, max: 8 }],
    ["B1", { min: 1, max: 15 }],
    ["C2", { min: 1, max: 15 }],
  ] as const)("asks AI for 10–20 lines of the right length at %s", async (level, words) => {
    const { operator, writer, collection } = await withWriter();

    await operator.generateDictationLessons({ collectionId: collection("truyen-ngan").id, level, count: 1 });

    expect(writer.calls[1]).toEqual({
      kind: "write",
      level,
      collection: "Đoạn văn ngắn",
      style: "story",
      scenario: "Tình huống 1",
      lines: { min: 10, max: 20 },
      words,
    });
  });
});

describe("Drafting Dictation Lessons unlike those a Collection has", () => {
  it("tells AI the titles of every Dictation Lesson in the Collection, to avoid them", async () => {
    const { operator, writer, collection } = await withWriter();
    const toeic = collection("toeic");
    const add = (collectionId: string, title: string, level: "A2" | "C1") =>
      operator.createDictationLesson({ collectionId, title, level });
    await add(toeic.id, "Đặt phòng khách sạn", "A2");
    await add(toeic.id, "Thông báo ở sân bay", "C1");
    await add(collection("ielts").id, "Thuê nhà", "A2");

    await operator.generateDictationLessons({ collectionId: toeic.id, level: "B1", count: 1 });

    expect(writer.calls[0]).toEqual({
      kind: "plan",
      level: "B1",
      collection: "Luyện nghe TOEIC",
      style: "toeic",
      count: 1,
      avoid: expect.arrayContaining(["Đặt phòng khách sạn", "Thông báo ở sân bay"]),
    });
    expect(writer.calls[0]).toMatchObject({ avoid: expect.not.arrayContaining(["Thuê nhà"]) });
  });

  it.each([
    ["truyen-thieu-nhi", "kids-story"],
    ["video-ngau-nhien", "video"],
    ["tin-tuc", "news"],
    ["ted", "ted"],
    ["toefl", "toefl"],
    ["oet", "oet"],
    ["ipa", "ipa"],
    ["con-so", "numbers"],
    ["danh-van-ten", "spelling"],
  ] as const)("asks AI for lessons in the style of the launch Collection %s", async (slug, style) => {
    const { operator, writer, collection } = await withWriter();

    await operator.generateDictationLessons({ collectionId: collection(slug).id, level: "B1", count: 1 });

    expect(writer.calls[0]).toMatchObject({ kind: "plan", style });
  });

  it("gives a Collection an Operator added its own name and no set style", async () => {
    const { operator, writer } = await withWriter();
    const business = await operator.createDictationCollection("Tiếng Anh thương mại");

    await operator.generateDictationLessons({ collectionId: business.id, level: "B2", count: 1 });

    expect(writer.calls[0]).toMatchObject({ collection: "Tiếng Anh thương mại", style: "other", avoid: [] });
  });
});

describe("Drafting Dictation Lessons with AI when it goes wrong", () => {
  type Brief = Parameters<typeof fakeDictationLesson>[0];
  const story = (brief: Brief, count?: number) => fakeDictationLesson(brief, count);

  it("tries a failed Dictation Lesson once more and keeps it when that works", async () => {
    const { operator, writer, collection } = await withWriter({
      write: (brief, attempt) => (attempt === 1 ? new Error("503") : story(brief)),
    });

    const run = await operator.generateDictationLessons({
      collectionId: collection("toeic").id,
      level: "B2",
      count: 1,
    });

    expect(run).toEqual({ created: [expect.any(String)], missing: 0, costUsd: 0.021 });
    expect(writer.calls.filter((c) => c.kind === "write")).toHaveLength(2);
  });

  it("keeps the Dictation Lessons that were written when another fails twice", async () => {
    const { operator, collection } = await withWriter({
      write: (brief) => (brief.scenario === "Tình huống 2" ? new Error("429") : story(brief)),
    });
    const toeic = collection("toeic");

    const run = await operator.generateDictationLessons({ collectionId: toeic.id, level: "B1", count: 3 });

    expect(run).toMatchObject({ missing: 1 });
    expect(run.created).toHaveLength(2);
    expect((await operator.listDictationLessons(toeic.id)).map((l) => l.title).sort()).toEqual([
      "Tình huống 1",
      "Tình huống 3",
    ]);
  });

  const line = (english: string, overrides: object = {}) => ({
    speaker: "Người kể",
    voice: "female" as const,
    english,
    vietnamese: "Một câu.",
    acceptedSpellings: [],
    ...overrides,
  });
  const lessonOf = (lines: ReturnType<typeof line>[], title = "Bài") => ({ title, lines });
  const short = (n: number) => Array.from({ length: n }, (_, i) => line(`I see line ${i + 1}.`));

  it.each([
    ["9 lines", "truyen-ngan", lessonOf(short(9))],
    ["21 lines", "truyen-ngan", lessonOf(short(21))],
    ["no title", "truyen-ngan", lessonOf(short(10), "  ")],
    ["a line of 9 words at A2", "truyen-ngan", lessonOf([...short(9), line("One two three four five six seven eight nine.")])],
    ["a line of 2 words at A2", "truyen-ngan", lessonOf([...short(9), line("Thank you.")])],
    ["a line with no translation", "truyen-ngan", lessonOf([...short(9), line("I see it now.", { vietnamese: " " })])],
    ["a line with no speaker", "truyen-ngan", lessonOf([...short(9), line("I see it now.", { speaker: "" })])],
    ["a conversation with one speaker", "hoi-thoai", lessonOf(short(10))],
    [
      "a story with no narrator",
      "truyen-ngan",
      lessonOf(short(10).map((l, i) => ({ ...l, speaker: i % 2 ? "Lan" : "Minh" }))),
    ],
  ])("counts a Dictation Lesson with %s twice as missing and saves nothing for it", async (_, slug, lesson) => {
    const { operator, writer, collection } = await withWriter({ write: () => lesson });

    const run = await operator.generateDictationLessons({ collectionId: collection(slug).id, level: "A2", count: 1 });

    expect(run).toEqual({ created: [], missing: 1, costUsd: 0.041 });
    expect(writer.calls.filter((c) => c.kind === "write")).toHaveLength(2);
    expect(await operator.listDictationLessons(collection(slug).id)).toEqual([]);
  });

  it("allows lines of up to 15 words from B1", async () => {
    const long = "One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.";
    const { operator, collection } = await withWriter({
      write: () => lessonOf([...short(9), line(long)]),
    });

    const run = await operator.generateDictationLessons({ collectionId: collection("ielts").id, level: "B1", count: 1 });

    expect(run.created).toHaveLength(1);
  });

  it("drops the Accepted Spellings and pronunciations that do not fit their line, and keeps the lesson", async () => {
    const { operator, collection } = await withWriter({
      write: () =>
        lessonOf([
          line("Mr Nguyen paid ten dollars for the colour.", {
            acceptedSpellings: [
              { phrase: "ten", spelling: "10" },
              { phrase: "colour", spelling: "color" },
              { phrase: "eleven", spelling: "11" },
              { phrase: "dollars", spelling: " " },
            ],
            pronunciations: [
              { word: "paid", uk: "peɪd", us: "peɪd" },
              { word: "Colour", uk: "ˈkʌlə", us: "ˈkʌlɚ" },
              { word: "eleven", uk: "ɪˈlevn", us: "ɪˈlevən" },
              { word: "ten dollars", uk: "ten ˈdɒləz", us: "ten ˈdɑːlərz" },
            ],
          }),
          ...short(9),
        ]),
    });

    const run = await operator.generateDictationLessons({ collectionId: collection("ielts").id, level: "B1", count: 1 });

    const lesson = await operator.getDictationLesson(run.created[0]);
    expect(lesson!.lines[0]).toMatchObject({
      acceptedSpellings: [
        { phrase: "ten", spelling: "10" },
        { phrase: "colour", spelling: "color" },
      ],
      pronunciations: [
        { word: "paid", uk: "peɪd", us: "peɪd" },
        { word: "colour", uk: "ˈkʌlə", us: "ˈkʌlɚ" },
      ],
    });
  });

  it("keeps each speaker in the voice of their first line", async () => {
    const { operator, collection } = await withWriter({
      write: (brief) => {
        const lesson = story(brief);
        lesson.lines[2].voice = "male"; // Anna, who began in a female voice
        return lesson;
      },
    });

    const run = await operator.generateDictationLessons({ collectionId: collection("hoi-thoai").id, level: "A2", count: 1 });

    const lesson = await operator.getDictationLesson(run.created[0]);
    expect(lesson!.lines[2]).toMatchObject({ speaker: "Anna", voice: "female" });
  });

  it("counts every Dictation Lesson as missing when planning fails twice", async () => {
    const { operator, writer, collection } = await withWriter({ scenarios: () => new Error("timeout") });

    expect(
      await operator.generateDictationLessons({ collectionId: collection("toeic").id, level: "B1", count: 3 }),
    ).toEqual({ created: [], missing: 3, costUsd: 0 });
    expect(writer.calls.map((c) => c.kind)).toEqual(["plan", "plan"]);
  });

  it("counts the Dictation Lessons AI planned no situation for as missing", async () => {
    const { operator, collection } = await withWriter({
      scenarios: () => ["Hỏi đường", " hỏi  đường ", "Đặt bàn"],
    });

    const run = await operator.generateDictationLessons({ collectionId: collection("toeic").id, level: "B1", count: 4 });

    expect(run).toMatchObject({ missing: 2 });
    expect(run.created).toHaveLength(2);
  });
});

async function withWriter(
  options: Parameters<typeof createFakeDictationWriter>[0] = {},
) {
  const writer = createFakeDictationWriter(options);
  const test = await createTestCore({ now, dictationWriter: writer });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  const operator = await test.core.asOperator(userId);
  const collections = await operator.listDictationCollections();
  const collection = (slug: string) => collections.find((c) => c.slug === slug)!;
  return { ...test, writer, operator, collection };
}
