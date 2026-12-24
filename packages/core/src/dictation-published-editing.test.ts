import { describe, expect, it } from "vitest";
import {
  DictationLessonNotDraftError,
  DictationLineAudioError,
  DictationLineError,
  type DictationLineInput,
} from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-14T08:00:00Z");

describe("Editing a published Dictation Lesson", () => {
  it("renames a published lesson and keeps it published", async () => {
    const { operator, id } = await withPublished();

    await operator.renameDictationLesson(id, { title: "  Coffee   first ", description: " Gọi  đồ uống. " });

    expect(await operator.getDictationLesson(id)).toMatchObject({
      title: "Coffee first",
      description: "Gọi đồ uống.",
      state: "published",
    });
  });

  it("saves a new speaker, translation and Accepted Spellings at once, keeping the audio and the Learner's work on the line", async () => {
    const { core, operator, id, learnerId, spoken } = await withPublished([
      line({ english: "Nice colour." }),
      line({ english: "Bye." }),
    ]);
    await core.saveDictationLine(learnerId, { lessonId: id, run: 1, position: 1 }, { outcome: "answer-seen" });
    await core.saveDictationLineNote(learnerId, { lessonId: id, position: 0 }, "colour");
    const before = (await operator.getDictationLesson(id))!.lines[0];
    spoken.length = 0;

    await operator.editDictationLine(
      id,
      0,
      line({
        speaker: "Ben",
        english: "Nice colour.",
        vietnamese: "Màu đẹp.",
        acceptedSpellings: [{ phrase: "colour", spelling: "color" }],
      }),
    );

    expect((await operator.getDictationLesson(id))!.lines[0]).toEqual({
      ...before,
      speaker: "Ben",
      vietnamese: "Màu đẹp.",
      acceptedSpellings: [{ phrase: "colour", spelling: "color" }],
    });
    expect(spoken).toEqual([]);
    const opened = (await core.openDictationLesson(learnerId, id))!;
    expect(opened.progress.outcomes).toEqual([null, "answer-seen"]);
    expect(opened.lines[0]).toMatchObject({ vietnamese: "Màu đẹp.", note: "colour" });
    // The new Accepted Spelling counts for the Learner at once.
    await expect(
      core.saveDictationLine(
        learnerId,
        { lessonId: id, run: 1, position: 0 },
        { outcome: "typed-right", typed: "nice color" },
      ),
    ).resolves.toMatchObject({ completions: 1 });
  });

  it("refuses a blank speaker, English or translation, saying which, and keeps the line", async () => {
    const { operator, id } = await withPublished();
    const before = await operator.getDictationLesson(id);

    const refused = operator.editDictationLine(id, 0, line({ speaker: " ", english: "", vietnamese: "" }));

    await expect(refused).rejects.toThrow(DictationLineError);
    await expect(refused).rejects.toMatchObject({
      problems: [
        { kind: "blank-part", part: "speaker" },
        { kind: "blank-part", part: "english" },
        { kind: "blank-part", part: "vietnamese" },
      ],
    });
    expect(await operator.getDictationLesson(id)).toEqual(before);
  });

  it("makes new audio in both accents for changed English or voice, and saves it with the line", async () => {
    const { core, operator, id, learnerId, heard } = await withPublished();

    await operator.editDictationLine(id, 0, line({ english: "Good evening.", voice: "male" }));

    const [changed] = (await operator.getDictationLesson(id))!.lines;
    expect([changed.english, heard(changed.audioUk), heard(changed.audioUs)]).toEqual([
      "Good evening.",
      "uk:male:Good evening.",
      "us:male:Good evening.",
    ]);
    const [studied] = (await core.openDictationLesson(learnerId, id))!.lines;
    expect([studied.english, heard(studied.audio)]).toEqual(["Good evening.", "uk:male:Good evening."]);
  });

  it("keeps the words and audio as they were when the new audio cannot be made, and saves on a retry", async () => {
    let down = true;
    const { operator, id, heard } = await withPublished(
      [line()],
      createFakeWordAudio({ fail: (text, accent) => down && text === "Good evening." && accent === "us" }),
    );
    const before = await operator.getDictationLesson(id);
    const edit = () => operator.editDictationLine(id, 0, line({ english: "Good evening.", vietnamese: "Chào buổi tối." }));

    await expect(edit()).rejects.toMatchObject(new DictationLineAudioError(["us"]));
    expect(await operator.getDictationLesson(id)).toEqual(before);

    down = false;
    await edit();
    const [changed] = (await operator.getDictationLesson(id))!.lines;
    expect([changed.vietnamese, heard(changed.audioUk), heard(changed.audioUs)]).toEqual([
      "Chào buổi tối.",
      "uk:female:Good evening.",
      "us:female:Good evening.",
    ]);
  });

  it("drops only the Grammar Highlights whose phrases are no longer in the line's new English", async () => {
    const { core, operator, learnerId } = await withPublished();
    await core.importDictationLessons(
      [
        {
          source: "a.json",
          content: {
            collection: "truyen-ngan",
            title: "Loài mới",
            level: "B1",
            lines: [
              {
                speaker: "Người kể",
                voice: "female",
                english: "So far they have been found here.",
                vietnamese: "Đến nay chúng được tìm thấy ở đây.",
                audio: "a.mp3",
                grammarHighlights: [
                  { point: "passive-voice", phrases: ["been found"], explanation: "Chúng được tìm thấy." },
                  { point: "present-perfect", phrases: ["So far", "have"], explanation: "Tính đến nay." },
                ],
              },
            ],
          },
        },
      ],
      "https://audio.example.com",
    );
    const stories = (await operator.getDictationCollection("truyen-ngan"))!;
    const [{ id }] = await operator.listDictationLessons(stories.id);
    const grammar = async () =>
      (await core.openDictationLesson(learnerId, id))!.lines[0].grammar.map(({ name }) => name);

    // A new translation alone keeps both.
    await operator.editDictationLine(id, 0, line({ english: "So far they have been found here." }));
    expect(await grammar()).toHaveLength(2);

    await operator.editDictationLine(id, 0, line({ english: "So far, we have seen them here." }));
    const kept = ["Thì hiện tại hoàn thành"];
    expect(await grammar()).toEqual(kept);

    // Dropped for good, not only out of sight.
    await operator.editDictationLine(id, 0, line({ english: "So far they have been found here." }));
    expect(await grammar()).toEqual(kept);
  });

  it("refuses adding, removing and moving lines, published or hidden, but still lets a hidden lesson's line be fixed", async () => {
    const { operator, id } = await withPublished([line({ english: "One." }), line({ english: "Two." })]);

    for (const state of ["published", "hidden"]) {
      if (state === "hidden") await operator.hideDictationLesson(id);
      await expect(operator.addDictationLine(id, line())).rejects.toThrow(DictationLessonNotDraftError);
      await expect(operator.removeDictationLine(id, 0)).rejects.toThrow(DictationLessonNotDraftError);
      await expect(operator.moveDictationLine(id, 0, 1)).rejects.toThrow(DictationLessonNotDraftError);
    }

    await operator.editDictationLine(id, 1, line({ english: "Two.", vietnamese: "Hai." }));
    const lesson = (await operator.getDictationLesson(id))!;
    expect(lesson.lines.map((said) => [said.english, said.vietnamese])).toEqual([
      ["One.", "Chào buổi sáng."],
      ["Two.", "Hai."],
    ]);
    expect(lesson.state).toBe("hidden");
  });
});

type Fake = ReturnType<typeof createFakeWordAudio>;

async function withPublished(lines: DictationLineInput[] = [line()], fake: Fake = createFakeWordAudio()) {
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  const id = await operator.createDictationLesson({ collectionId: talk.id, title: "At the café", level: "A2" });
  for (const input of lines) await operator.addDictationLine(id, input);
  await operator.generateDictationAudio(id);
  expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
  const learnerId = (await test.core.ensureLearner(await test.signUp("learner@example.com"))).id;
  return { ...test, ...fake, operator, id, learnerId };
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
