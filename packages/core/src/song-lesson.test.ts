import { describe, expect, it } from "vitest";
import {
  BlankArtistError,
  BlankLyricsError,
  BlankTitleError,
  DictationLineError,
  InvalidYoutubeLinkError,
  SongCollectionError,
  type SongLessonInput,
} from ".";
import { createFakeDictationWriter, createTestCore } from "./testing";

const now = new Date("2026-12-14T08:00:00Z");

describe("Song Lesson", () => {
  it("lets an Operator create a draft Song Lesson in Học qua bài hát, one line per line of lyrics", async () => {
    const { operator, songs } = await withOperator();

    const id = await operator.createSongLesson(song({ lyrics: "Hello from the other side\n\n  I must have   called\n" }));

    expect(await operator.getDictationLesson(id)).toEqual({
      id,
      title: "Hello",
      description: null,
      level: "B1",
      state: "draft",
      source: "operator",
      collection: { id: songs.id, slug: "hoc-qua-bai-hat", name: "Học qua bài hát" },
      song: { videoId: "YQHsXMglC9A", artist: "Adele" },
      lines: [
        songLine(0, "Hello from the other side"),
        songLine(1, "I must have called"),
      ],
    });
  });

  it("lists a Song Lesson with its singer and number of lines", async () => {
    const { operator, songs } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo" }));

    expect(await operator.listDictationLessons(songs.id)).toEqual([
      { id, title: "Hello", level: "B1", state: "draft", source: "operator", artist: "Adele", lineCount: 2 },
    ]);
  });

  it.each([
    "https://www.youtube.com/watch?v=YQHsXMglC9A",
    "  youtube.com/watch?feature=share&v=YQHsXMglC9A&t=42s ",
    "https://m.youtube.com/watch?v=YQHsXMglC9A",
    "https://music.youtube.com/watch?v=YQHsXMglC9A&list=RD",
    "https://youtu.be/YQHsXMglC9A?si=abc",
    "https://www.youtube.com/embed/YQHsXMglC9A",
    "https://www.youtube-nocookie.com/embed/YQHsXMglC9A",
    "https://www.youtube.com/shorts/YQHsXMglC9A",
    "https://www.youtube.com/live/YQHsXMglC9A",
    "http://www.youtube.com/v/YQHsXMglC9A",
  ])("keeps the video id of the link %j", async (youtubeLink) => {
    const { operator } = await withOperator();

    const id = await operator.createSongLesson(song({ youtubeLink }));

    expect((await operator.getDictationLesson(id))!.song).toEqual({ videoId: "YQHsXMglC9A", artist: "Adele" });
  });

  it.each([
    "",
    "not a link",
    "https://vimeo.com/76979871",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch?v=YQHsXMglC9A9",
    "https://www.youtube.com/",
    "https://evil.com/watch?v=YQHsXMglC9A",
    "https://notyoutube.com/watch?v=YQHsXMglC9A",
    "ftp://youtu.be/YQHsXMglC9A",
  ])("refuses the link %j as not a YouTube video", async (youtubeLink) => {
    const { operator, songs } = await withOperator();

    await expect(operator.createSongLesson(song({ youtubeLink }))).rejects.toThrow(InvalidYoutubeLinkError);
    expect(await operator.listDictationLessons(songs.id)).toEqual([]);
  });

  it("refuses a Song Lesson with no title or no singer", async () => {
    const { operator, songs } = await withOperator();

    await expect(operator.createSongLesson(song({ title: "  " }))).rejects.toThrow(BlankTitleError);
    await expect(operator.createSongLesson(song({ artist: "  " }))).rejects.toThrow(BlankArtistError);
    expect(await operator.listDictationLessons(songs.id)).toEqual([]);
  });

  it("refuses a Song Lesson with no lyrics, since its lines come only from them", async () => {
    const { operator, songs } = await withOperator();

    await expect(operator.createSongLesson(song({ lyrics: " \n\n  " }))).rejects.toThrow(BlankLyricsError);
    expect(await operator.listDictationLessons(songs.id)).toEqual([]);
  });

  it("does not let an Operator delete Học qua bài hát, the only home of Song Lessons", async () => {
    const { operator, songs } = await withOperator();

    await expect(operator.deleteDictationCollection(songs.id)).rejects.toThrow(SongCollectionError);
    expect(await operator.getDictationCollection("hoc-qua-bai-hat")).not.toBeNull();
  });

  it("keeps every other kind of Dictation Lesson out of Học qua bài hát", async () => {
    const { operator, songs } = await withOperator();
    const talk = (await operator.getDictationCollection("hoi-thoai"))!;
    const draft = await operator.createDictationLesson({ collectionId: talk.id, title: "At the café", level: "A2" });

    await expect(
      operator.createDictationLesson({ collectionId: songs.id, title: "At the café", level: "A2" }),
    ).rejects.toThrow(SongCollectionError);
    await expect(
      operator.editDictationLessonDetails(draft, { collectionId: songs.id, title: "At the café", level: "A2" }),
    ).rejects.toThrow(SongCollectionError);
    expect(await operator.listDictationLessons(songs.id)).toEqual([]);
  });

  it("keeps a Song Lesson in Học qua bài hát", async () => {
    const { operator } = await withOperator();
    const talk = (await operator.getDictationCollection("hoi-thoai"))!;
    const id = await operator.createSongLesson(song());

    await expect(
      operator.editDictationLessonDetails(id, { collectionId: talk.id, title: "Hello", level: "B1" }),
    ).rejects.toThrow(SongCollectionError);
  });

  it("does not let AI draft lessons for Học qua bài hát", async () => {
    const writer = createFakeDictationWriter();
    const { operator, songs } = await withOperator({ dictationWriter: writer });
    const batch = { collectionId: songs.id, level: "B1" as const, count: 1 };

    await expect(operator.estimateDictationBatch(batch)).rejects.toThrow(SongCollectionError);
    await expect(operator.generateDictationLessons(batch)).rejects.toThrow(SongCollectionError);
    expect(writer.calls).toEqual([]);
  });

  it("lets an Operator change the English, translation and Accepted Spellings of a line of a song", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "Hello from the other side\nI must've called" }));

    await operator.editSongLine(id, 1, {
      english: "  I must've   called a thousand times ",
      vietnamese: " Chắc anh đã gọi cả ngàn lần ",
      acceptedSpellings: [{ phrase: "must've", spelling: "must have" }],
    });

    expect((await operator.getDictationLesson(id))!.lines[1]).toEqual({
      ...songLine(1, "I must've called a thousand times"),
      vietnamese: "Chắc anh đã gọi cả ngàn lần",
      acceptedSpellings: [{ phrase: "must've", spelling: "must have" }],
    });
  });

  it("refuses an Accepted Spelling that is not in the line of the song", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song());

    await expect(
      operator.editSongLine(id, 0, {
        english: "Hello from the other side",
        vietnamese: "",
        acceptedSpellings: [{ phrase: "goodbye", spelling: "bye" }],
      }),
    ).rejects.toThrow(DictationLineError);
  });

  it("does not give a line of a song a speaker or a voice", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song());
    const spoken = { speaker: "Anna", voice: "female" as const, english: "Hi.", vietnamese: "Chào.", acceptedSpellings: [] };

    await expect(operator.addDictationLine(id, spoken)).rejects.toThrow(SongCollectionError);
    await expect(operator.editDictationLine(id, 0, spoken)).rejects.toThrow(SongCollectionError);
    expect((await operator.getDictationLesson(id))!.lines).toEqual([songLine(0, "Hello from the other side")]);
  });

  it("edits only lines of a song as lines of a song", async () => {
    const { operator } = await withOperator();
    const talk = (await operator.getDictationCollection("hoi-thoai"))!;
    const id = await operator.createDictationLesson({ collectionId: talk.id, title: "At the café", level: "A2" });
    await operator.addDictationLine(id, {
      speaker: "Anna",
      voice: "female",
      english: "Hi.",
      vietnamese: "Chào.",
      acceptedSpellings: [],
    });

    await expect(
      operator.editSongLine(id, 0, { english: "Hi.", vietnamese: "Chào.", acceptedSpellings: [] }),
    ).rejects.toThrow(SongCollectionError);
  });

  it("lets an Operator mark when each line of a draft song starts, out of order or not, and clear a mark", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo\nThree" }));

    await operator.setSongLineStarts(id, [1200, 900, null]);

    expect((await operator.getDictationLesson(id))!.lines.map((line) => line.startMs)).toEqual([1200, 900, null]);
  });

  it("keeps the starts of lines when a line of the song is edited", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo" }));
    await operator.setSongLineStarts(id, [0, 3000]);

    await operator.editSongLine(id, 1, { english: "Two!", vietnamese: "Hai", acceptedSpellings: [] });

    expect((await operator.getDictationLesson(id))!.lines.map((line) => line.startMs)).toEqual([0, 3000]);
  });

  it.each([
    { starts: [0], why: "too few" },
    { starts: [0, 1000, 2000], why: "too many" },
    { starts: [-100, 1000], why: "negative" },
    { starts: [0, 1000.5], why: "not whole milliseconds" },
  ])("refuses starts that are $why", async ({ starts }) => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo" }));

    await expect(operator.setSongLineStarts(id, starts)).rejects.toThrow();
    expect((await operator.getDictationLesson(id))!.lines.map((line) => line.startMs)).toEqual([null, null]);
  });

  it("marks starts only of lines of a song", async () => {
    const { operator } = await withOperator();
    const talk = (await operator.getDictationCollection("hoi-thoai"))!;
    const id = await operator.createDictationLesson({ collectionId: talk.id, title: "At the café", level: "A2" });
    await operator.addDictationLine(id, { speaker: "Anna", voice: "female", english: "Hi.", vietnamese: "Chào.", acceptedSpellings: [] });

    await expect(operator.setSongLineStarts(id, [0])).rejects.toThrow(SongCollectionError);
  });

  it("publishes a song whose every line has its start and translation, with no audio in either accent", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo" }));
    await translate(operator, id, ["Một", "Hai"]);
    await operator.setSongLineStarts(id, [0, 3000]);

    expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
    expect((await operator.getDictationLesson(id))!.state).toBe("published");
  });

  it("names every line of a song still missing its start or translation", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo\nThree" }));
    await translate(operator, id, ["Một", "", "Ba"]);
    await operator.setSongLineStarts(id, [0, 3000, null]);

    expect(await operator.publishDictationLesson(id)).toEqual({
      published: false,
      reasons: [
        { kind: "incomplete-line", position: 1, missing: ["vietnamese"] },
        { kind: "incomplete-line", position: 2, missing: ["startMs"] },
      ],
    });
    expect((await operator.getDictationLesson(id))!.state).toBe("draft");
  });

  it("names every line of a song that does not start after the line before it", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One\nTwo\nThree\nFour" }));
    await translate(operator, id, ["Một", "Hai", "Ba", "Bốn"]);
    await operator.setSongLineStarts(id, [1000, 1000, 5000, 4000]);

    expect(await operator.publishDictationLesson(id)).toEqual({
      published: false,
      reasons: [
        { kind: "start-not-after-previous", position: 1 },
        { kind: "start-not-after-previous", position: 3 },
      ],
    });
  });

  it("refuses a song with a line whose English was cleared", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song({ lyrics: "One" }));
    await operator.editSongLine(id, 0, { english: " ", vietnamese: "Một", acceptedSpellings: [] });
    await operator.setSongLineStarts(id, [0]);

    expect(await operator.publishDictationLesson(id)).toEqual({
      published: false,
      reasons: [{ kind: "incomplete-line", position: 0, missing: ["english"] }],
    });
  });

  it("refuses a song left with no lines", async () => {
    const { operator } = await withOperator();
    const id = await operator.createSongLesson(song());
    await operator.removeDictationLine(id, 0);

    expect(await operator.publishDictationLesson(id)).toEqual({ published: false, reasons: [{ kind: "no-lines" }] });
  });
});

describe("Learning a Song Lesson", () => {
  it("opens a published song with its video, its singer and the clip of each line, and no audio", async () => {
    const { core, learnerId, publishSong } = await withLearner();
    const id = await publishSong(song({ lyrics: "Hello\nIt's me", title: "Hello", artist: "Adele" }), [1500, 4200]);

    const lesson = await core.openDictationLesson(learnerId, id);

    expect(lesson).toMatchObject({
      id,
      title: "Hello",
      collection: { slug: "hoc-qua-bai-hat", name: "Học qua bài hát" },
      song: { youtubeVideoId: "YQHsXMglC9A", artist: "Adele" },
      progress: { run: 1, completions: 0, outcomes: [null, null] },
    });
    expect(lesson!.lines.map(({ english, vietnamese, audio, clip, grammar }) => ({ english, vietnamese, audio, clip, grammar }))).toEqual([
      { english: "Hello", vietnamese: "Dòng 1", audio: null, clip: { startMs: 1500, endMs: 4200 }, grammar: [] },
      // The last line plays on to the end of the video.
      { english: "It's me", vietnamese: "Dòng 2", audio: null, clip: { startMs: 4200, endMs: null }, grammar: [] },
    ]);
  });

  it("lists the published songs of Học qua bài hát with their singers", async () => {
    const { core, operator, learnerId, publishSong } = await withLearner();
    await publishSong(song({ title: "Yesterday", artist: "The Beatles", level: "B1", lyrics: "Yesterday\nAll my troubles" }), [0, 2000]);
    await operator.createSongLesson(song({ title: "Draft" }));

    expect(await core.dictationLessons(learnerId, "hoc-qua-bai-hat")).toEqual([
      {
        id: expect.any(String),
        title: "Yesterday",
        artist: "The Beatles",
        description: null,
        level: "B1",
        lineCount: 2,
        status: "not-started",
        percent: 0,
        completions: 0,
        runCount: 0,
        lengthMs: null,
      },
    ]);
  });

  it("finds songs by words of their title or their singer, and filters them by level and status", async () => {
    const { core, learnerId, publishSong } = await withLearner();
    await publishSong(song({ title: "Hello", artist: "Adele", level: "B1" }), [0]);
    await publishSong(song({ title: "Yesterday", artist: "The Beatles", level: "A2" }), [0]);
    const titles = async (filter: Parameters<typeof core.dictationLessons>[2]) =>
      (await core.dictationLessons(learnerId, "hoc-qua-bai-hat", filter))!.map(({ title }) => title);

    expect(await titles({ search: "beatles" })).toEqual(["Yesterday"]);
    expect(await titles({ search: "hello adele" })).toEqual(["Hello"]);
    expect(await titles({ level: "B1" })).toEqual(["Hello"]);
    expect(await titles({ status: "completed" })).toEqual([]);
  });

  it("keeps a Dictation Run of a song and completes it as any other lesson", async () => {
    const { core, learnerId, publishSong } = await withLearner();
    const lessonId = await publishSong(song({ lyrics: "Hello, it's me\nI was wondering" }), [0, 3000]);
    const save = (position: number, answer: Parameters<typeof core.saveDictationLine>[2]) =>
      core.saveDictationLine(learnerId, { lessonId, run: 1, position }, answer);

    expect(await save(0, { outcome: "typed-right", typed: "hello its me" })).toMatchObject({
      run: 1,
      completions: 0,
      outcomes: ["typed-right", null],
    });
    expect(await save(1, { outcome: "answer-seen" })).toMatchObject({
      run: 1,
      completions: 1,
      outcomes: ["typed-right", "answer-seen"],
    });
    expect((await core.dictationLessons(learnerId, "hoc-qua-bai-hat"))![0]).toMatchObject({
      status: "completed",
      completions: 1,
    });
  });

  it("leaves a repeated line of a song untyped, and completes the run once every other line is done", async () => {
    const { core, learnerId, publishSong } = await withLearner();
    const lessonId = await publishSong(song({ lyrics: "Hello, it's me\nI was wondering\nhello its me!" }), [0, 3000, 6000]);
    const save = (position: number, answer: Parameters<typeof core.saveDictationLine>[2]) =>
      core.saveDictationLine(learnerId, { lessonId, run: 1, position }, answer);

    expect((await core.openDictationLesson(learnerId, lessonId))!.progress.outcomes).toEqual([null, null, "repeated"]);
    expect(await save(0, { outcome: "typed-right", typed: "hello its me" })).toMatchObject({
      completions: 0,
      outcomes: ["typed-right", null, "repeated"],
    });
    expect(await save(1, { outcome: "answer-seen" })).toMatchObject({
      run: 1,
      completions: 1,
      outcomes: ["typed-right", "answer-seen", "repeated"],
    });
  });

  it("counts neither the lines nor how far the Learner is with a song's repeated lines", async () => {
    const { core, learnerId, publishSong } = await withLearner();
    const lessonId = await publishSong(song({ lyrics: "Hello\nIt's me\nHello\nHello" }), [0, 1000, 2000, 3000]);
    await core.saveDictationLine(learnerId, { lessonId, run: 1, position: 0 }, { outcome: "answer-seen" });

    expect((await core.dictationLessons(learnerId, "hoc-qua-bai-hat"))![0]).toMatchObject({
      lineCount: 2,
      status: "in-progress",
      percent: 50,
    });
    expect(await core.unfinishedDictationLessons(learnerId)).toMatchObject([{ id: lessonId, percent: 50 }]);
  });

  it("saves nothing for a repeated line of a song, as it is never typed", async () => {
    const { core, learnerId, publishSong } = await withLearner();
    const lessonId = await publishSong(song({ lyrics: "Hello\nHello" }), [0, 3000]);

    await expect(
      core.saveDictationLine(learnerId, { lessonId, run: 1, position: 1 }, { outcome: "answer-seen" }),
    ).rejects.toThrow();
    expect((await core.openDictationLesson(learnerId, lessonId))!.progress).toEqual({
      run: 1,
      completions: 0,
      outcomes: [null, "repeated"],
    });
  });
});

async function translate(operator: Awaited<ReturnType<typeof withOperator>>["operator"], id: string, vietnamese: string[]) {
  const { lines } = (await operator.getDictationLesson(id))!;
  for (const line of lines) {
    await operator.editSongLine(id, line.position, {
      english: line.english,
      vietnamese: vietnamese[line.position],
      acceptedSpellings: [],
    });
  }
}

async function withOperator(deps: Omit<Parameters<typeof createTestCore>[0], "now"> = {}) {
  const test = await createTestCore({ now, ...deps });
  const operator = await test.signInOperator();
  const songs = (await operator.getDictationCollection("hoc-qua-bai-hat"))!;
  return { ...test, operator, songs };
}

/** A core with a Learner, and an Operator who publishes songs translated line by line. */
async function withLearner() {
  const test = await withOperator();
  const learner = await test.core.ensureLearner(await test.signUp("learner@example.com"));
  let added = 0;

  /** Publishes `input` with its lines starting at `startsMs`, a second after the song before. */
  async function publishSong(input: SongLessonInput, startsMs: number[]) {
    test.clock.set(new Date(now.getTime() + ++added * 1000));
    const id = await test.operator.createSongLesson(input);
    await translate(test.operator, id, startsMs.map((_, i) => `Dòng ${i + 1}`));
    await test.operator.setSongLineStarts(id, startsMs);
    expect(await test.operator.publishDictationLesson(id)).toEqual({ published: true });
    return id;
  }

  return { ...test, learnerId: learner.id, publishSong };
}

function song(overrides: Partial<SongLessonInput> = {}): SongLessonInput {
  return {
    youtubeLink: "https://www.youtube.com/watch?v=YQHsXMglC9A",
    title: "Hello",
    artist: "Adele",
    level: "B1",
    lyrics: "Hello from the other side",
    ...overrides,
  };
}

function songLine(position: number, english: string) {
  return {
    id: expect.any(String),
    position,
    speaker: "",
    voice: null,
    english,
    vietnamese: "",
    acceptedSpellings: [],
    pronunciations: [],
    grammarHighlights: [],
    audioUk: null,
    audioUs: null,
    startMs: null,
  };
}
