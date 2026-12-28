import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CuratedDeckValidationError, VOCABULARY_TOPICS, type Core } from ".";
import {
  courseFile,
  createTestCore,
  deckFile,
  inDeckFile,
  wordInput as word,
  type ContentFile,
} from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

const toeic = courseFile("toeic", { title: "TOEIC" });
const ielts = courseFile("ielts", { title: "IELTS", levelScale: "ielts" });

const meetings = deckFile("hop-hanh", [], {
  topic: "cong-viec",
  words: [word("agenda"), word("minutes")],
});

const email = deckFile("email", [], {
  topic: "truyen-thong",
  level: "225-549",
  words: [word("attach", { partOfSpeech: "v" })],
});

/** `deck` with its content changed by `overrides`. */
function edited(deck: ContentFile, overrides: Record<string, unknown>) {
  const { words } = overrides;
  return {
    ...deck,
    content: {
      ...(deck.content as object),
      ...overrides,
      ...(Array.isArray(words) && { words: inDeckFile(words) }),
    },
  };
}

/** The ids of the Words a published Deck shows, in order. */
async function wordIdsOf(core: Core, slug: string) {
  return (await core.getCuratedDeck(slug))!.words.map((w) => w.id);
}

describe("Curated Deck import", () => {
  it("creates Curated Decks that Learners see with Course, level, Vocabulary Topic and Word count, in Topic order", async () => {
    const { core } = await createTestCore({ now });

    await core.importContent({ courses: [toeic], decks: [email, meetings] });

    expect(await core.listCuratedDecks()).toEqual([
      {
        slug: "hop-hanh",
        course: { slug: "toeic", title: "TOEIC", levelScale: "toeic" },
        level: "550-784",
        state: "published",
        topic: { key: "cong-viec", name: "Công việc" },
        wordCount: 2,
      },
      {
        slug: "email",
        course: { slug: "toeic", title: "TOEIC", levelScale: "toeic" },
        level: "225-549",
        state: "published",
        topic: { key: "truyen-thong", name: "Truyền thông" },
        wordCount: 1,
      },
    ]);
  });

  it("creates Courses with their level scale", async () => {
    const { core } = await createTestCore({ now });

    await core.importContent({ courses: [toeic, ielts], decks: [] });

    expect(await core.listCourses()).toEqual([
      {
        slug: "toeic",
        title: "TOEIC",
        levelScale: "toeic",
        levels: ["120-224", "225-549", "550-784", "785-944", "945-990"],
      },
      {
        slug: "ielts",
        title: "IELTS",
        levelScale: "ielts",
        levels: ["1.0-2.5", "3.0-3.5", "4.0-5.0", "5.5-6.5", "7.0-8.0"],
      },
    ]);
  });

  it("puts a Deck in a Course created by an earlier import", async () => {
    const { core } = await createTestCore({ now });
    await core.importContent({ courses: [ielts], decks: [] });

    await core.importContent({
      courses: [],
      decks: [deckFile("moi-truong", ["climate"], { course: "ielts", level: "5.5-6.5" })],
    });

    expect(await core.listCuratedDecks()).toEqual([
      expect.objectContaining({
        slug: "moi-truong",
        course: { slug: "ielts", title: "IELTS", levelScale: "ielts" },
        level: "5.5-6.5",
      }),
    ]);
  });

  it("skips a Course that already exists, leaving it as it was", async () => {
    const { core } = await createTestCore({ now });
    await core.importContent({ courses: [toeic], decks: [] });

    await core.importContent({
      courses: [courseFile("toeic", { title: "TOEIC mới", levelScale: "cefr" })],
      decks: [],
    });

    expect(await core.listCourses()).toEqual([
      expect.objectContaining({ title: "TOEIC", levelScale: "toeic" }),
    ]);
  });

  it("creates each Word with its meaning, British and American IPA and example, in file order", async () => {
    const { core } = await createTestCore({ now });
    const schedule = word("schedule", {
      partOfSpeech: "v",
      meaning: "lên lịch",
      ipaUk: "/ˈʃedjuːl/",
      ipaUs: "/ˈskedʒuːl/",
      example: "Let's schedule a call.",
      exampleTranslation: "Hãy lên lịch một cuộc gọi.",
    });

    await core.importContent({
      courses: [toeic],
      decks: [edited(email, { words: [schedule, word("reply")] })],
    });

    const deck = await core.getCuratedDeck("email");
    expect(deck?.words).toEqual([
      {
        id: expect.any(String),
        term: "schedule",
        partOfSpeech: "v",
        meaning: "lên lịch",
        ipaUk: "/ˈʃedjuːl/",
        ipaUs: "/ˈskedʒuːl/",
        audioUk: null,
        audioUs: null,
        definition: "a word for schedule",
        definitionTranslation: "một từ chỉ schedule",
        example: "Let's schedule a call.",
        exampleTranslation: "Hãy lên lịch một cuộc gọi.",
      },
      expect.objectContaining({ term: "reply" }),
    ]);
  });

  it("keeps a Word's Definition, tidied, in English and Vietnamese", async () => {
    const { core } = await createTestCore({ now });
    const agenda = word("agenda", {
      definition: " a list of things  to discuss ",
      definitionTranslation: "danh sách việc cần bàn",
    });

    await core.importContent({
      courses: [toeic],
      decks: [edited(meetings, { words: [agenda] })],
    });

    expect((await core.getCuratedDeck("hop-hanh"))?.words).toMatchObject([
      {
        term: "agenda",
        definition: "a list of things to discuss",
        definitionTranslation: "danh sách việc cần bàn",
      },
    ]);
  });

  it("puts a Word listed by two Decks in the Word Library once", async () => {
    const { importDecks, core } = await createTestCore({ now });

    await importDecks(
      deckFile("hop-hanh", ["agenda", "meeting"]),
      deckFile("cong-so", ["meeting"]),
    );

    const [, meeting] = await wordIdsOf(core, "hop-hanh");
    expect(await wordIdsOf(core, "cong-so")).toEqual([meeting]);
  });

  it("matches the same Word by term, whatever its case and extra spaces, and part of speech", async () => {
    const { importDecks, core } = await createTestCore({ now });
    await importDecks(deckFile("hop-hanh", ["follow up"]));

    await importDecks(
      edited(email, {
        words: [
          word("  Follow   Up "),
          word("follow up", { partOfSpeech: "phrasal verb" }),
        ],
      }),
    );

    const [followUp] = await wordIdsOf(core, "hop-hanh");
    const [same, verb] = await wordIdsOf(core, "email");
    expect(same).toBe(followUp);
    expect(verb).not.toBe(followUp);
  });

  it("keeps a Library Word as it is when a new Deck lists it differently", async () => {
    const { importDecks, core } = await createTestCore({ now });
    await importDecks(meetings);

    await importDecks(edited(email, { words: [word("agenda", { meaning: "nghị trình" })] }));

    const [agenda] = (await core.getCuratedDeck("email"))!.words;
    expect(agenda.meaning).toBe("nghĩa của agenda");
  });

  it("skips a Deck that already exists, leaving it as it was", async () => {
    const { importDecks, core } = await createTestCore({ now });
    await importDecks(meetings);
    const before = await core.getCuratedDeck("hop-hanh");

    await importDecks(
      edited(meetings, {
        topic: "an-uong",
        words: [word("agenda", { meaning: "nghị trình" }), word("deadline")],
      }),
    );

    expect(await core.getCuratedDeck("hop-hanh")).toEqual(before);
  });

  it("skips a Deck whose Course has a Deck of its level and Topic", async () => {
    const { importDecks, core } = await createTestCore({ now });
    await importDecks(meetings);

    expect(
      await importDecks(
        deckFile("cuoc-hop", ["deadline"], { topic: "cong-viec" }),
        deckFile("cuoc-hop-b2", ["deadline"], { topic: "cong-viec", level: "785-944" }),
      ),
    ).toMatchObject({ decks: { created: 1, skipped: ["cuoc-hop"] } });
    expect((await core.listCuratedDecks()).map((d) => d.slug)).toEqual([
      "hop-hanh",
      "cuoc-hop-b2",
    ]);
  });

  it("reports what each import created, reused and skipped", async () => {
    const { core } = await createTestCore({ now });

    expect(await core.importContent({ courses: [toeic], decks: [meetings, email] })).toEqual({
      courses: { created: 1, skipped: [] },
      decks: { created: 2, skipped: [] },
      words: { created: 3, reused: 0 },
    });

    expect(
      await core.importContent({
        courses: [toeic, ielts],
        decks: [meetings, deckFile("cong-so", ["agenda", "attach", "deadline"])],
      }),
    ).toEqual({
      courses: { created: 1, skipped: ["toeic"] },
      decks: { created: 1, skipped: ["hop-hanh"] },
      words: { created: 2, reused: 1 },
    });
  });

  // All the real content: longer than other tests on a busy machine.
  it("imports the content folder: the TOEIC and IELTS Courses and their Decks", { timeout: 120_000 }, async () => {
    const { core } = await createTestCore({ now });

    await core.importContent({
      courses: await contentFiles("courses"),
      decks: await contentFiles("decks"),
    });

    expect(await core.listCourses()).toEqual([
      expect.objectContaining({ slug: "ielts", title: "IELTS" }),
      expect.objectContaining({ slug: "toeic", title: "TOEIC" }),
    ]);
    const decks = await core.listCuratedDecks({ course: "toeic" });
    // The team's IELTS sets follow its TOEIC ones, a few Words added or left out.
    const ieltsDecks = await core.listCuratedDecks({ course: "ielts" });
    expect(
      Object.fromEntries(ieltsDecks.map((d) => [d.slug, `${d.level}: ${d.wordCount}`])),
    ).toEqual({
      "ielts-a1-an-uong": "1.0-2.5: 54",
      "ielts-a1-cam-xuc": "1.0-2.5: 35",
      "ielts-a1-con-nguoi": "1.0-2.5: 24",
      "ielts-a1-cong-viec": "1.0-2.5: 21",
      "ielts-a1-do-thi": "1.0-2.5: 16",
      "ielts-a1-du-lich": "1.0-2.5: 33",
      "ielts-a1-giao-duc": "1.0-2.5: 26",
      "ielts-a1-hanh-dong": "1.0-2.5: 69",
      "ielts-a1-khac": "1.0-2.5: 5",
      "ielts-a1-khai-niem": "1.0-2.5: 46",
      "ielts-a1-khoa-hoc": "1.0-2.5: 12",
      "ielts-a1-kinh-te": "1.0-2.5: 10",
      "ielts-a1-ngu-phap": "1.0-2.5: 114",
      "ielts-a1-nha-cua": "1.0-2.5: 77",
      "ielts-a1-suc-khoe": "1.0-2.5: 27",
      "ielts-a1-the-thao": "1.0-2.5: 20",
      "ielts-a1-thien-nhien": "1.0-2.5: 38",
      "ielts-a1-thoi-gian": "1.0-2.5: 97",
      "ielts-a1-tinh-chat": "1.0-2.5: 62",
      "ielts-a1-truyen-thong": "1.0-2.5: 64",
      "ielts-a1-van-hoa": "1.0-2.5: 28",
      "ielts-a2-an-uong": "3.0-3.5: 27",
      "ielts-a2-cam-xuc": "3.0-3.5: 40",
      "ielts-a2-con-nguoi": "3.0-3.5: 16",
      "ielts-a2-cong-viec": "3.0-3.5: 51",
      "ielts-a2-do-thi": "3.0-3.5: 8",
      "ielts-a2-du-lich": "3.0-3.5: 38",
      "ielts-a2-giao-duc": "3.0-3.5: 19",
      "ielts-a2-hanh-dong": "3.0-3.5: 58",
      "ielts-a2-khac": "3.0-3.5: 7",
      "ielts-a2-khai-niem": "3.0-3.5: 68",
      "ielts-a2-khoa-hoc": "3.0-3.5: 35",
      "ielts-a2-ngu-phap": "3.0-3.5: 34",
      "ielts-a2-nha-cua": "3.0-3.5: 46",
      "ielts-a2-suc-khoe": "3.0-3.5: 36",
      "ielts-a2-the-thao": "3.0-3.5: 27",
      "ielts-a2-thien-nhien": "3.0-3.5: 46",
      "ielts-a2-thoi-gian": "3.0-3.5: 59",
      "ielts-a2-tinh-chat": "3.0-3.5: 75",
      "ielts-a2-truyen-thong": "3.0-3.5: 42",
      "ielts-a2-van-hoa": "3.0-3.5: 35",
      "ielts-a2-xa-hoi": "3.0-3.5: 36",
      "ielts-b1-an-uong": "4.0-5.0: 20",
      "ielts-b1-cam-xuc": "4.0-5.0: 72",
      "ielts-b1-con-nguoi": "4.0-5.0: 21",
      "ielts-b1-cong-viec": "4.0-5.0: 56",
      "ielts-b1-do-thi": "4.0-5.0: 12",
      "ielts-b1-du-lich": "4.0-5.0: 28",
      "ielts-b1-giao-duc": "4.0-5.0: 31",
      "ielts-b1-hanh-dong": "4.0-5.0: 42",
      "ielts-b1-khai-niem": "4.0-5.0: 55",
      "ielts-b1-khoa-hoc": "4.0-5.0: 29",
      "ielts-b1-kinh-te": "4.0-5.0: 16",
      "ielts-b1-ngu-phap": "4.0-5.0: 16",
      "ielts-b1-nha-cua": "4.0-5.0: 42",
      "ielts-b1-suc-khoe": "4.0-5.0: 31",
      "ielts-b1-the-thao": "4.0-5.0: 9",
      "ielts-b1-thien-nhien": "4.0-5.0: 41",
      "ielts-b1-thoi-gian": "4.0-5.0: 33",
      "ielts-b1-tinh-chat": "4.0-5.0: 68",
      "ielts-b1-truyen-thong": "4.0-5.0: 39",
      "ielts-b1-van-hoa": "4.0-5.0: 41",
      "ielts-b1-xa-hoi": "4.0-5.0: 66",
      "ielts-b2-an-uong": "5.5-6.5: 19",
      "ielts-b2-cam-xuc": "5.5-6.5: 133",
      "ielts-b2-con-nguoi": "5.5-6.5: 25",
      "ielts-b2-cong-viec": "5.5-6.5: 133",
      "ielts-b2-do-thi": "5.5-6.5: 41",
      "ielts-b2-du-lich": "5.5-6.5: 47",
      "ielts-b2-giao-duc": "5.5-6.5: 47",
      "ielts-b2-hanh-dong": "5.5-6.5: 104",
      "ielts-b2-khai-niem": "5.5-6.5: 103",
      "ielts-b2-khoa-hoc": "5.5-6.5: 82",
      "ielts-b2-kinh-te": "5.5-6.5: 42",
      "ielts-b2-ngu-phap": "5.5-6.5: 10",
      "ielts-b2-nha-cua": "5.5-6.5: 42",
      "ielts-b2-suc-khoe": "5.5-6.5: 83",
      "ielts-b2-the-thao": "5.5-6.5: 24",
      "ielts-b2-thien-nhien": "5.5-6.5: 69",
      "ielts-b2-thoi-gian": "5.5-6.5: 94",
      "ielts-b2-tinh-chat": "5.5-6.5: 159",
      "ielts-b2-truyen-thong": "5.5-6.5: 70",
      "ielts-b2-van-hoa": "5.5-6.5: 61",
      "ielts-b2-xa-hoi": "5.5-6.5: 182",
      "ielts-c1-an-uong": "7.0-8.0: 15",
      "ielts-c1-cam-xuc": "7.0-8.0: 119",
      "ielts-c1-con-nguoi": "7.0-8.0: 22",
      "ielts-c1-cong-viec": "7.0-8.0: 91",
      "ielts-c1-do-thi": "7.0-8.0: 22",
      "ielts-c1-du-lich": "7.0-8.0: 30",
      "ielts-c1-giao-duc": "7.0-8.0: 30",
      "ielts-c1-hanh-dong": "7.0-8.0: 131",
      "ielts-c1-khac": "7.0-8.0: 5",
      "ielts-c1-khai-niem": "7.0-8.0: 83",
      "ielts-c1-khoa-hoc": "7.0-8.0: 68",
      "ielts-c1-kinh-te": "7.0-8.0: 37",
      "ielts-c1-nha-cua": "7.0-8.0: 19",
      "ielts-c1-suc-khoe": "7.0-8.0: 61",
      "ielts-c1-the-thao": "7.0-8.0: 13",
      "ielts-c1-thien-nhien": "7.0-8.0: 60",
      "ielts-c1-thoi-gian": "7.0-8.0: 63",
      "ielts-c1-tinh-chat": "7.0-8.0: 117",
      "ielts-c1-truyen-thong": "7.0-8.0: 67",
      "ielts-c1-van-hoa": "7.0-8.0: 69",
      "ielts-c1-xa-hoi": "7.0-8.0: 292",
    });

    /** The number of Decks and of Words in them at a TOEIC level. */
    const atLevel = (level: string) => {
      const own = decks.filter((d) => d.level === level);
      return {
        decks: own.length,
        words: own.reduce((sum, d) => sum + d.wordCount, 0),
      };
    };
    // 21 A1 Decks from the team's word list; Công sở at A2.
    expect(atLevel("120-224")).toEqual({ decks: 21, words: 878 });
    expect(atLevel("225-549")).toEqual({ decks: 20, words: 794 });
    expect(atLevel("550-784")).toEqual({ decks: 21, words: 695 });
    expect(atLevel("785-944")).toEqual({ decks: 21, words: 1307 });
    expect(atLevel("945-990")).toEqual({ decks: 21, words: 1277 });
  });

  describe("validation", () => {
    async function problemsOf(promise: Promise<unknown>) {
      const error = await promise.then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(CuratedDeckValidationError);
      return (error as CuratedDeckValidationError).problems;
    }

    it("names the file and place of every problem, and imports nothing", async () => {
      const { core } = await createTestCore({ now });

      const problems = await problemsOf(
        core.importContent({
          courses: [toeic],
          decks: [
            email,
            {
              source: "hop-hanh.json",
              content: {
                slug: "Họp Hành",
                course: "toeic",
                level: "550-784",
                topic: "hop-hanh",
                words: inDeckFile([
                  word("agenda", { partOfSpeech: "noun" }),
                  { ...word(""), exmple: "typo" },
                ]),
              },
            },
          ],
        }),
      );

      expect(problems).toEqual([
        "hop-hanh.json: slug: must be lowercase letters, digits and dashes",
        `hop-hanh.json: topic: must be one of ${VOCABULARY_TOPICS.map((t) => t.key).join(", ")} (got "hop-hanh")`,
        'hop-hanh.json: words[0].partOfSpeech: must be one of n, v, adj, adv, prep, conj, pron, art, det, num, interj, phrase, phrasal verb (got "noun")',
        "hop-hanh.json: words[1].term: must be a non-empty string",
        "hop-hanh.json: words[1].exmple: unknown field",
      ]);
      expect(await core.listCourses()).toEqual([]);
      expect(await core.listCuratedDecks()).toEqual([]);
    });

    it("rejects files that are not course or deck objects", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importContent({
            courses: [toeic, { source: "courses/x.json", content: "toeic" }],
            decks: [
              { source: "list.json", content: [] },
              edited(email, { words: "attach" }),
            ],
          }),
        ),
      ).toEqual([
        "courses/x.json: must be an object",
        "list.json: must be an object",
        "decks/email.json: words: must be a list",
      ]);
    });

    it("rejects a Course without a known level scale", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importContent({
            courses: [courseFile("toeic", { title: "", levelScale: "toefl", extra: 1 })],
            decks: [],
          }),
        ),
      ).toEqual([
        "courses/toeic.json: title: must be a non-empty string",
        'courses/toeic.json: levelScale: must be one of cefr, ielts, toeic (got "toefl")',
        "courses/toeic.json: extra: unknown field",
      ]);
    });

    it("rejects a Deck in an unknown Course or with a level off its Course's scale", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importContent({
            courses: [toeic],
            decks: [
              edited(meetings, { level: "B1" }),
              edited(email, { course: "ielts" }),
            ],
          }),
        ),
      ).toEqual([
        'decks/hop-hanh.json: level: must be one of 120-224, 225-549, 550-784, 785-944, 945-990 for Course "toeic" (got "B1")',
        'decks/email.json: course: no Course "ielts" in the files or the database',
      ]);
    });

    it("rejects a Course with the slug of a page of the app", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(core.importContent({ courses: [courseFile("tu-dien")], decks: [] })),
      ).toEqual(['courses/tu-dien.json: slug: "tu-dien" is a page of the app']);
    });

    it("rejects the same Word twice in a Deck, repeated Deck and Course slugs, and two Decks of one Course, level and Topic", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importContent({
            courses: [toeic, { ...toeic, source: "courses/toeic-2.json" }],
            decks: [
              edited(meetings, { words: [word("agenda"), word("minutes"), word(" Agenda ")] }),
              { ...meetings, source: "decks/b.json" },
            ],
          }),
        ),
      ).toEqual([
        'courses/toeic-2.json: slug: "toeic" is already used by courses/toeic.json',
        'decks/hop-hanh.json: words[2]: "agenda (n)" is already in this Deck',
        'decks/b.json: slug: "hop-hanh" is already used by decks/hop-hanh.json',
        "decks/b.json: topic: decks/hop-hanh.json has a Deck of this Course, level and Topic already",
      ]);
    });

    it("rejects a Word missing either half of its Definition", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importContent({
            courses: [toeic],
            decks: [
              edited(meetings, {
                words: [
                  { ...word("agenda"), definitionTranslation: undefined },
                  word("minutes", { definition: "  " }),
                  word("memo"),
                ],
              }),
            ],
          }),
        ),
      ).toEqual([
        "decks/hop-hanh.json: words[0].definitionVi: must be a non-empty string",
        "decks/hop-hanh.json: words[1].definition: must be a non-empty string",
      ]);
      expect(await core.listCuratedDecks()).toEqual([]);
    });

    it("rejects a Definition that is not text or is longer than 200 characters", async () => {
      const { core } = await createTestCore({ now });

      expect(
        await problemsOf(
          core.importContent({
            courses: [toeic],
            decks: [
              edited(meetings, {
                words: [
                  { ...word("agenda"), definition: 3 },
                  word("minutes", {
                    definition: `${"a".repeat(200)}  `,
                    definitionTranslation: "b".repeat(201),
                  }),
                ],
              }),
            ],
          }),
        ),
      ).toEqual([
        "decks/hop-hanh.json: words[0].definition: must be a non-empty string",
        "decks/hop-hanh.json: words[1].definitionVi: must be at most 200 characters",
      ]);
      expect(await core.listCuratedDecks()).toEqual([]);
    });
  });
});

/** A file of content/words holding `words`, given as deck file input. */
function wordFile(slug: string, words: object[], extra: Record<string, unknown> = {}) {
  return { source: `words/${slug}.json`, content: { slug, words: inDeckFile(words), ...extra } };
}

describe("Word file import", () => {
  it("adds a word file's Words to the Word Library, in no Deck, where the Dictionary finds them", async () => {
    const { core, signUp } = await createTestCore({ now });
    const the = word("the", { partOfSpeech: "art", meaning: "cái, con, những" });

    expect(
      await core.importContent({ courses: [], decks: [], words: [wordFile("function-words", [the])] }),
    ).toEqual({
      courses: { created: 0, skipped: [] },
      decks: { created: 0, skipped: [] },
      words: { created: 1, reused: 0 },
    });

    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    const { words } = await core.lookUpWords(learner.id, "the");
    expect(words).toMatchObject([{ term: "the", partOfSpeech: "art", meaning: "cái, con, những" }]);
    expect(await core.listCuratedDecks()).toEqual([]);
  });

  it("keeps a Library Word as it is when a word file lists it again", async () => {
    const { importDecks, core } = await createTestCore({ now });
    await importDecks(meetings);

    expect(
      await core.importContent({
        courses: [],
        decks: [],
        words: [wordFile("them", [word("agenda", { meaning: "nghị trình" }), word("memo")])],
      }),
    ).toMatchObject({ words: { created: 1, reused: 1 } });
    const [agenda] = (await core.getCuratedDeck("hop-hanh"))!.words;
    expect(agenda.meaning).toBe("nghĩa của agenda");
  });

  it("imports content/words: the function words left out of every Deck", async () => {
    const { core, signUp } = await createTestCore({ now });

    const { words } = await core.importContent({
      courses: [],
      decks: [],
      words: await contentFiles("words"),
    });

    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    const exactly = async (term: string) =>
      (await core.lookUpWords(learner.id, term)).words
        .filter((w) => w.term === term)
        .map((w) => w.partOfSpeech);
    expect(await exactly("the")).toEqual(["art"]);
    expect(await exactly("I")).toEqual(["pron"]);
    expect((await exactly("no")).sort()).toEqual(["det", "interj"]);
    expect(words).toEqual({ created: 20, reused: 0 });
  });

  it("rejects a word file with a bad slug, an unknown field or a Word listed twice, and imports nothing", async () => {
    const { core, signUp } = await createTestCore({ now });

    const error = await core
      .importContent({
        courses: [],
        decks: [],
        words: [
          wordFile("Từ", [word("a"), word(" A ")], { level: "A1" }),
          { source: "words/x.json", content: [] },
        ],
      })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(CuratedDeckValidationError);
    expect((error as CuratedDeckValidationError).problems).toEqual([
      "words/Từ.json: slug: must be lowercase letters, digits and dashes",
      "words/Từ.json: level: unknown field",
      'words/Từ.json: words[1]: "a (n)" is already in this file',
      "words/x.json: must be an object",
    ]);
    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    expect((await core.lookUpWords(learner.id, "a")).words).toEqual([]);
  });
});

/** The JSON files of a folder of content/, as scripts/import-decks.ts reads them. */
async function contentFiles(folder: string): Promise<ContentFile[]> {
  const dir = path.join(import.meta.dirname, "../../../content", folder);
  const names = (await readdir(dir, { recursive: true }))
    .map((n) => n.replaceAll(path.sep, "/"))
    .filter((n) => n.endsWith(".json"))
    .sort();
  return Promise.all(
    names.map(async (name) => ({
      source: `content/${folder}/${name}`,
      content: JSON.parse(await readFile(path.join(dir, name), "utf8")),
    })),
  );
}
