import { describe, expect, it } from "vitest";
import {
  type DictationLineInput,
  type GrammarHighlight,
  GrammarHighlightError,
  NotOperatorError,
  SongCollectionError,
} from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-25T08:00:00Z");

describe("Editing the Grammar Highlights of a Dictation Line", () => {
  it.each(["draft", "published", "hidden"] as const)("adds, changes and deletes them in a %s lesson", async (state) => {
    const { operator, id, highlights, set } = await withLesson(state);

    await set(0, [
      { point: "passive-voice", phrases: [" been   found "], explanation: "  Chúng được  tìm thấy. " },
      perfect,
    ]);
    expect(await highlights()).toEqual([[passive, perfect], []]);

    const changed = { ...passive, explanation: "Ai tìm thấy không quan trọng." };
    await set(0, [changed]);
    expect(await highlights()).toEqual([[changed], []]);

    await set(0, []);
    expect(await highlights()).toEqual([[], []]);
    expect((await operator.getDictationLesson(id))!.state).toBe(state);
  });

  it.each(["draft", "published"] as const)("refuses wrong ones in a %s lesson, saying which and why, and keeps the old", async (state) => {
    const { highlights, set } = await withLesson(state);
    await set(0, [passive]);

    const saving = set(0, [
      { point: "du-bao", phrases: ["have", "So far", "foun"], explanation: " " },
      { ...passive, phrases: [] },
      perfect,
    ]);

    await expect(saving).rejects.toThrow(GrammarHighlightError);
    await expect(saving).rejects.toMatchObject({
      problems: [
        { kind: "too-many-in-line", most: 2 },
        { kind: "unknown-point", index: 0, point: "du-bao" },
        // In the line, but before "have".
        { kind: "phrase-not-in-line", index: 0, phrase: "So far" },
        { kind: "phrase-not-in-line", index: 0, phrase: "foun" },
        { kind: "blank-explanation", index: 0 },
        { kind: "no-phrases", index: 1 },
      ],
    });
    expect(await highlights()).toEqual([[passive], []]);
  });

  it.each(["draft", "published"] as const)("explains a Grammar Point at most twice in a %s lesson", async (state) => {
    const { highlights, set } = await withLesson(state, ["It was found.", "It was seen.", "It was lost."]);
    const was = (phrase: string): GrammarHighlight => ({ ...passive, phrases: [phrase] });
    await set(0, [was("was found")]);
    await set(2, [was("was lost")]);

    await expect(
      set(1, [{ ...passive, point: "past-simple", phrases: ["was"] }, was("was seen")]),
    ).rejects.toMatchObject({
      problems: [{ kind: "too-many-in-lesson", index: 1, point: "passive-voice", most: 2, positions: [0, 2] }],
    });
    expect(await highlights()).toEqual([[was("was found")], [], [was("was lost")]]);

    // A line's own old ones do not count against its new ones.
    await set(2, [was("lost")]);
    await set(0, []);
    await set(1, [was("was seen")]);
    expect(await highlights()).toEqual([[], [was("was seen")], [was("lost")]]);
  });

  it("makes no audio and keeps the Learner's Dictation Run and Line Note in a published lesson", async () => {
    const { core, signUp, operator, id, spoken, set } = await withLesson("published");
    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    await core.saveDictationLine(learnerId, { lessonId: id, run: 1, position: 0 }, { outcome: "answer-seen" });
    await core.saveDictationLineNote(learnerId, { lessonId: id, position: 0 }, "nối âm");
    const before = (await operator.getDictationLesson(id))!;
    const opened = (await core.openDictationLesson(learnerId, id))!;

    await set(0, [passive]);

    const [first, ...rest] = before.lines;
    expect(await operator.getDictationLesson(id)).toEqual({
      ...before,
      lines: [{ ...first, grammarHighlights: [passive] }, ...rest],
    });
    expect(spoken).toEqual([]);
    const reopened = (await core.openDictationLesson(learnerId, id))!;
    expect(reopened.progress).toEqual(opened.progress);
    expect(reopened.lines[0]).toEqual({
      ...opened.lines[0],
      note: "nối âm",
      grammar: [{ name: "Câu bị động", phrases: ["been found"], explanation: "Chúng được tìm thấy.", lesson: null }],
    });
  });

  it.each(["draft", "published"] as const)("tells which ones a line's new English deleted in a %s lesson", async (state) => {
    const { operator, id, highlights, set } = await withLesson(state);
    await set(0, [passive, perfect]);

    const same = await operator.editDictationLine(id, 0, {
      ...line("So far they have been found here."),
      vietnamese: "Bản dịch mới.",
    });
    expect(same).toEqual({ dropped: [] });

    expect(await operator.editDictationLine(id, 0, line("So far we have seen them here."))).toEqual({ dropped: [passive] });
    expect(await highlights()).toEqual([[perfect], []]);
  });

  it("refuses them for a Song Lesson", async () => {
    const { operator } = await withLesson("draft");
    const song = await operator.createSongLesson({
      youtubeLink: "https://www.youtube.com/watch?v=YQHsXMglC9A",
      title: "Hello",
      artist: "Adele",
      level: "B1",
      lyrics: "They have been found",
    });

    const [line] = (await operator.getDictationLesson(song))!.lines;
    await expect(operator.setGrammarHighlights(song, line.id, [passive])).rejects.toThrow(SongCollectionError);
    expect((await operator.getDictationLesson(song))!.lines[0].grammarHighlights).toEqual([]);
  });

  it("refuses a line the lesson does not have", async () => {
    const { operator, id } = await withLesson("published");
    const missing = "00000000-0000-0000-0000-000000000000";

    await expect(operator.setGrammarHighlights(id, missing, [])).rejects.toThrow(`No Dictation Line "${missing}"`);
  });

  it("changes the line it was asked to, though the line has moved since", async () => {
    const { operator, id, highlights, set } = await withLesson("draft");
    await set(0, [passive]);
    const second = (await operator.getDictationLesson(id))!.lines[1].id;
    await operator.moveDictationLine(id, 1, 0);

    await operator.setGrammarHighlights(id, second, []);

    expect(await highlights()).toEqual([[], [passive]]);
  });

  it("is for Operators only", async () => {
    const { core, signUp } = await withLesson("draft");

    await expect(core.asOperator(await signUp("learner@example.com"))).rejects.toThrow(NotOperatorError);
  });

  it("does not let an import bring back or add to what the Operator wrote, even once deleted", async () => {
    const { core, highlights, set } = await withLesson("published");
    await set(0, [passive]);
    await set(0, []);

    expect((await core.importDictationLessons([file], "https://audio.example.com")).filled).toBe(0);
    expect(await highlights()).toEqual([[], []]);
  });

  it("still lets an import fill a lesson saved with none, which never had any", async () => {
    const { core, highlights, set } = await withLesson("published");
    await set(0, []);

    expect((await core.importDictationLessons([file], "https://audio.example.com")).filled).toBe(1);
    expect(await highlights()).toEqual([[], [{ ...passive, phrases: ["been seen"] }]]);
  });
});

const passive: GrammarHighlight = {
  point: "passive-voice",
  phrases: ["been found"],
  explanation: "Chúng được tìm thấy.",
};
const perfect: GrammarHighlight = {
  point: "present-perfect",
  phrases: ["So far", "have"],
  explanation: "Tính đến nay.",
};

/** The file of withLesson's lesson, with a Grammar Highlight for its second line. */
const file = {
  source: "a.json",
  content: {
    collection: "hoi-thoai",
    title: "New species",
    level: "B1",
    lines: [{ ...line("They have been seen."), audio: "a.mp3", grammarHighlights: [{ ...passive, phrases: ["been seen"] }] }],
  },
};

/** A lesson in `state` with a line saying each of `english`. */
async function withLesson(
  state: "draft" | "published" | "hidden",
  english = ["So far they have been found here.", "They have been seen."],
) {
  const fake = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  const id = await operator.createDictationLesson({ collectionId: talk.id, title: "New species", level: "B1" });
  for (const said of english) await operator.addDictationLine(id, line(said));
  await operator.generateDictationAudio(id);
  if (state !== "draft") expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
  if (state === "hidden") await operator.hideDictationLesson(id);
  fake.spoken.length = 0;
  /** The Grammar Highlights of each line, as the Operator reads them. */
  const highlights = async () => (await operator.getDictationLesson(id))!.lines.map((l) => l.grammarHighlights);
  /** Gives the line now at `position` these Grammar Highlights. */
  const set = async (position: number, given: GrammarHighlight[]) =>
    operator.setGrammarHighlights(id, (await operator.getDictationLesson(id))!.lines[position].id, given);
  return { ...test, ...fake, operator, id, highlights, set };
}

function line(english: string): DictationLineInput {
  return { speaker: "Anna", voice: "female", english, vietnamese: "Bản dịch.", acceptedSpellings: [] };
}
