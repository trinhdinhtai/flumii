import { describe, expect, it } from "vitest";
import { DictationLessonNotDraftError, type DictationLineInput } from ".";
import { createFakeWordAudio, createTestCore, deckFile } from "./testing";

const now = new Date("2026-12-10T08:00:00Z");

describe("Publishing a Dictation Lesson", () => {
  it("publishes a draft whose every line is complete and has audio in both accents", async () => {
    const { operator, id } = await withDraft([line(), line({ english: "Bye." })]);
    await operator.generateDictationAudio(id);

    expect(await operator.publishDictationLesson(id)).toEqual({ published: true });

    expect((await operator.getDictationLesson(id))!.state).toBe("published");
  });

  it("refuses a draft with no lines", async () => {
    const { operator, id } = await withDraft([]);

    expect(await operator.publishDictationLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "no-lines" }],
    });
    expect((await operator.getDictationLesson(id))!.state).toBe("draft");
  });

  it("lists everything every line is still missing", async () => {
    const audio = createFakeWordAudio({ fail: (text, accent) => text === "Two." && accent === "uk" });
    const { operator, id } = await withDraft(
      [
        line({ english: "One." }),
        line({ english: "Two.", speaker: " ", vietnamese: "" }),
        line({ english: "" }),
      ],
      audio,
    );
    await operator.generateDictationAudio(id);

    expect(await operator.publishDictationLesson(id)).toEqual({
      published: false,
      reasons: [
        { kind: "incomplete-line", position: 1, missing: ["speaker", "vietnamese", "audioUk"] },
        { kind: "incomplete-line", position: 2, missing: ["english", "audioUk", "audioUs"] },
      ],
    });
    expect((await operator.getDictationLesson(id))!.state).toBe("draft");
  });

  it("hides a published lesson and publishes it again", async () => {
    const { operator, id } = await withPublished();

    await operator.hideDictationLesson(id);
    expect((await operator.getDictationLesson(id))!.state).toBe("hidden");

    expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
    expect((await operator.getDictationLesson(id))!.state).toBe("published");
  });

  it("only hides a published lesson", async () => {
    const { operator, id } = await withDraft([line()]);

    await expect(operator.hideDictationLesson(id)).rejects.toThrow(
      "Only a published Dictation Lesson can be hidden",
    );
  });

  it("keeps a published or hidden lesson, its lines and their audio from being changed", async () => {
    const { operator, id } = await withPublished();
    const details = { collectionId: (await operator.getDictationLesson(id))!.collection.id, title: "New", level: "B1" } as const;

    await expect(operator.editDictationLine(id, 0, line({ english: "Hi." }))).rejects.toThrow(
      DictationLessonNotDraftError,
    );
    await expect(operator.editDictationLessonDetails(id, details)).rejects.toThrow(DictationLessonNotDraftError);
    await expect(operator.generateDictationAudio(id)).rejects.toThrow(DictationLessonNotDraftError);
    await operator.hideDictationLesson(id);
    await expect(operator.addDictationLine(id, line())).rejects.toThrow(DictationLessonNotDraftError);
    await expect(operator.deleteDictationLesson(id)).rejects.toThrow(DictationLessonNotDraftError);
  });

  it("leaves Word audio as it was", async () => {
    const { operator, id, importDecks, core, heard } = await withDraft([line({ english: "agenda" })]);
    await importDecks(deckFile("hop-hanh", ["agenda"]));
    await core.generateWordAudio();

    await operator.generateDictationAudio(id);
    await operator.publishDictationLesson(id);
    await operator.hideDictationLesson(id);

    const [agenda] = (await core.getCuratedDeck("hop-hanh"))!.words;
    expect([heard(agenda.audioUk), heard(agenda.audioUs)]).toEqual(["uk:agenda", "us:agenda"]);
    const [said] = (await operator.getDictationLesson(id))!.lines;
    expect([heard(said.audioUk), heard(said.audioUs)]).toEqual(["uk:female:agenda", "us:female:agenda"]);
  });
});

async function withDraft(lines: DictationLineInput[], fake = createFakeWordAudio()) {
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  const id = await operator.createDictationLesson({
    collectionId: talk.id,
    title: "At the café",
    level: "A2",
  });
  for (const input of lines) await operator.addDictationLine(id, input);
  return { ...test, ...fake, operator, id };
}

async function withPublished() {
  const draft = await withDraft([line()]);
  await draft.operator.generateDictationAudio(draft.id);
  expect(await draft.operator.publishDictationLesson(draft.id)).toEqual({ published: true });
  return draft;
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
