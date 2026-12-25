import { describe, expect, it } from "vitest";
import {
  BlankTitleError,
  DictationLineError,
  type DictationLineInput,
} from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-12-09T08:00:00Z");

describe("Dictation Lesson", () => {
  it("lets an Operator create a draft Dictation Lesson in a Collection", async () => {
    const { operator, talk } = await withOperator();

    const id = await operator.createDictationLesson({
      collectionId: talk.id,
      title: "  At the   café ",
      description: "  Gọi đồ uống ở quán. ",
      level: "A2",
    });

    expect(await operator.getDictationLesson(id)).toEqual({
      id,
      title: "At the café",
      description: "Gọi đồ uống ở quán.",
      level: "A2",
      state: "draft",
      source: "operator",
      collection: { id: talk.id, slug: "hoi-thoai", name: "Hội thoại" },
      song: null,
      lines: [],
    });
  });

  it("refuses a Dictation Lesson with a blank title", async () => {
    const { operator, talk } = await withOperator();

    await expect(
      operator.createDictationLesson({ collectionId: talk.id, title: " ", level: "B1" }),
    ).rejects.toThrow(BlankTitleError);
  });

  it("refuses a Dictation Lesson in a Collection that does not exist", async () => {
    const { operator } = await withOperator();
    const missing = "00000000-0000-0000-0000-000000000000";

    await expect(
      operator.createDictationLesson({ collectionId: missing, title: "Hi", level: "B1" }),
    ).rejects.toThrow(`No Dictation Collection "${missing}"`);
  });

  it("lets an Operator change a draft's title, level and Collection", async () => {
    const { operator, id } = await withDraft();
    const stories = (await operator.getDictationCollection("truyen-ngan"))!;

    await operator.editDictationLessonDetails(id, {
      collectionId: stories.id,
      title: "The lost key",
      level: "B1",
    });

    expect(await operator.getDictationLesson(id)).toMatchObject({
      title: "The lost key",
      level: "B1",
      collection: { slug: "truyen-ngan" },
    });
  });

  it("lists a Collection's Dictation Lessons by level, with their number of lines", async () => {
    const { operator, talk } = await withOperator();
    const hard = await operator.createDictationLesson({ collectionId: talk.id, title: "Hard", level: "C1" });
    const easy = await operator.createDictationLesson({ collectionId: talk.id, title: "Easy", level: "A1" });
    await operator.addDictationLine(easy, line());

    expect(await operator.listDictationLessons(talk.id)).toEqual([
      { id: easy, title: "Easy", level: "A1", state: "draft", source: "operator", artist: null, lineCount: 1 },
      { id: hard, title: "Hard", level: "C1", state: "draft", source: "operator", artist: null, lineCount: 0 },
    ]);
  });

  it("lets an Operator delete a draft with its lines", async () => {
    const { operator, talk, id } = await withDraft();
    await operator.addDictationLine(id, line());

    await operator.deleteDictationLesson(id);

    expect(await operator.getDictationLesson(id)).toBeNull();
    expect(await operator.listDictationLessons(talk.id)).toEqual([]);
  });
});

describe("Dictation Line", () => {
  it("saves each line's speaker, voice, English, translation and Accepted Spellings", async () => {
    const { operator, id } = await withDraft();

    await operator.addDictationLine(id, {
      speaker: " Siobhan ",
      voice: "female",
      english: "Siobhan  painted the fence  ten colours.",
      vietnamese: "Siobhan sơn hàng rào mười màu.",
      acceptedSpellings: [
        { phrase: "colours", spelling: "colors" },
        { phrase: "ten", spelling: "10" },
      ],
    });

    expect((await operator.getDictationLesson(id))!.lines).toEqual([
      {
        id: expect.any(String),
        position: 0,
        speaker: "Siobhan",
        voice: "female",
        english: "Siobhan painted the fence ten colours.",
        vietnamese: "Siobhan sơn hàng rào mười màu.",
        acceptedSpellings: [
          { phrase: "colours", spelling: "colors" },
          { phrase: "ten", spelling: "10" },
        ],
        pronunciations: [],
        grammarHighlights: [],
        audioUk: null,
        audioUs: null,
        startMs: null,
      },
    ]);
  });

  it("lets a draft keep a line with blanks, which only stop it being published later", async () => {
    const { operator, id } = await withDraft();

    await operator.addDictationLine(id, line({ speaker: "", english: "", vietnamese: "" }));

    expect((await operator.getDictationLesson(id))!.lines).toHaveLength(1);
  });

  it.each([
    ["at the start", "Good morning", "Good day"],
    ["in the middle", "the colour", "the color"],
    ["at the end", "of the day.", "of the day"],
    ["of more words than its spelling", "good morning", "gm"],
    ["whatever its case, punctuation and apostrophes", "MORNING, it's", "morning its"],
  ])("accepts an Accepted Spelling of words %s of the line", async (_where, phrase, spelling) => {
    const { operator, id } = await withDraft();
    const english = "Good morning, it's the colour of the day.";

    await operator.addDictationLine(id, line({ english, acceptedSpellings: [{ phrase, spelling }] }));

    expect((await operator.getDictationLesson(id))!.lines[0].acceptedSpellings).toEqual([
      { phrase, spelling },
    ]);
  });

  it("counts a hyphen as a space when finding a phrase in the line", async () => {
    const { operator, id } = await withDraft();

    await operator.addDictationLine(
      id,
      line({
        english: "It was a well-known shop.",
        acceptedSpellings: [{ phrase: "well known", spelling: "wellknown" }],
      }),
    );

    expect((await operator.getDictationLesson(id))!.lines).toHaveLength(1);
  });

  it("refuses an Accepted Spelling whose words are not in the line, saying which", async () => {
    const { operator, id } = await withDraft();

    const saving = operator.addDictationLine(
      id,
      line({
        english: "Siobhan painted it red.",
        acceptedSpellings: [
          { phrase: "colour", spelling: "color" },
          { phrase: "painted red", spelling: "painted-red" },
          { phrase: "red", spelling: "  " },
        ],
      }),
    );

    await expect(saving).rejects.toThrow(DictationLineError);
    await expect(saving).rejects.toMatchObject({
      problems: [
        { kind: "phrase-not-in-line", phrase: "colour" },
        { kind: "phrase-not-in-line", phrase: "painted red" },
        { kind: "blank-spelling", phrase: "red" },
      ],
    });
    expect((await operator.getDictationLesson(id))!.lines).toEqual([]);
  });

  it("refuses an Accepted Spelling with only part of a word", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.addDictationLine(
        id,
        line({ english: "Colourful birds.", acceptedSpellings: [{ phrase: "colour", spelling: "color" }] }),
      ),
    ).rejects.toThrow(DictationLineError);
  });

  it("refuses an Accepted Spelling with no phrase", async () => {
    const { operator, id } = await withDraft();

    await expect(
      operator.addDictationLine(id, line({ acceptedSpellings: [{ phrase: " ", spelling: "x" }] })),
    ).rejects.toMatchObject({ problems: [{ kind: "blank-phrase", spelling: "x" }] });
  });

  it("lets an Operator edit a line", async () => {
    const { operator, id } = await withDraft();
    await operator.addDictationLine(id, line({ english: "First." }));
    await operator.addDictationLine(id, line({ english: "Second." }));

    await operator.editDictationLine(id, 1, line({ speaker: "Tom", voice: "male", english: "Second, fixed." }));

    expect((await operator.getDictationLesson(id))!.lines.map((l) => [l.speaker, l.voice, l.english])).toEqual([
      ["Anna", "female", "First."],
      ["Tom", "male", "Second, fixed."],
    ]);
  });

  it("checks an edited line as it checks a new one", async () => {
    const { operator, id } = await withDraft();
    await operator.addDictationLine(id, line());

    await expect(
      operator.editDictationLine(id, 0, line({ acceptedSpellings: [{ phrase: "Zed", spelling: "Zee" }] })),
    ).rejects.toThrow(DictationLineError);
  });

  it("lets an Operator remove a line, closing the gap", async () => {
    const { operator, id } = await withDraft();
    for (const english of ["One.", "Two.", "Three."]) {
      await operator.addDictationLine(id, line({ english }));
    }

    await operator.removeDictationLine(id, 1);

    expect(await englishOf(operator, id)).toEqual(["One.", "Three."]);
    expect((await operator.getDictationLesson(id))!.lines.map((l) => l.position)).toEqual([0, 1]);
  });

  it("lets an Operator move a line to another place", async () => {
    const { operator, id } = await withDraft();
    for (const english of ["One.", "Two.", "Three.", "Four."]) {
      await operator.addDictationLine(id, line({ english }));
    }

    await operator.moveDictationLine(id, 3, 0);
    await operator.moveDictationLine(id, 1, 2);

    expect(await englishOf(operator, id)).toEqual(["Four.", "Two.", "One.", "Three."]);
  });

  it("refuses a line position the draft does not have", async () => {
    const { operator, id } = await withDraft();
    await operator.addDictationLine(id, line());

    await expect(operator.editDictationLine(id, 1, line())).rejects.toThrow("No Dictation Line at position 1");
    await expect(operator.removeDictationLine(id, -1)).rejects.toThrow();
    await expect(operator.moveDictationLine(id, 0, 1)).rejects.toThrow();
  });
});

type Operator = Awaited<ReturnType<typeof withOperator>>["operator"];

async function withOperator() {
  const test = await createTestCore({ now });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  return { ...test, operator, talk };
}

async function withDraft() {
  const test = await withOperator();
  const id = await test.operator.createDictationLesson({
    collectionId: test.talk.id,
    title: "At the café",
    level: "A2",
  });
  return { ...test, id };
}

function line(overrides: Partial<DictationLineInput> = {}): DictationLineInput {
  return {
    speaker: "Anna",
    voice: "female",
    english: "Good morning.",
    vietnamese: "Chào buổi sáng.",
    acceptedSpellings: [],
    ...overrides,
  };
}

async function englishOf(operator: Operator, id: string) {
  return (await operator.getDictationLesson(id))!.lines.map((l) => l.english);
}
