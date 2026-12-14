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
    position,
    speaker: "",
    voice: null,
    english,
    vietnamese: "",
    acceptedSpellings: [],
    pronunciations: [],
    audioUk: null,
    audioUs: null,
    startMs: null,
  };
}
