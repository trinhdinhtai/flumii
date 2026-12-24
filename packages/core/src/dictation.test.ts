import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  DictationLineNotRightError,
  LINE_NOTE_MAX_LENGTH,
  LineNoteTooLongError,
  type DictationLessonDetails,
  type DictationLineInput,
} from ".";
import { createFakeWordAudio, createTestCore, silentMp3 } from "./testing";

const now = new Date("2026-12-10T08:00:00Z");

describe("Choosing a Dictation Lesson", () => {
  it("lists every Dictation Collection in order with how many lessons are published and completed", async () => {
    const { core, learnerId, addLesson, saveRight } = await setUp();
    const done = await addLesson({ title: "At the café" }, "published", [line({ english: "One." })]);
    await addLesson({ title: "On the bus" });
    await addLesson({ title: "Draft" }, "draft");
    await addLesson({ title: "Hidden" }, "hidden");
    await saveRight(done, 0, "one");

    const collections = await core.dictationCollections(learnerId);

    expect(collections.map(({ name, lessonCount, completedCount }) => [name, lessonCount, completedCount]).slice(0, 4)).toEqual([
      ["Đoạn văn ngắn", 0, 0],
      ["Hội thoại", 2, 1],
      ["Truyện thiếu nhi", 0, 0],
      ["Luyện nghe TOEIC", 0, 0],
    ]);
    expect(collections).toHaveLength(14);
  });

  it("does not count a completed lesson once it is hidden", async () => {
    const { core, learnerId, operator, addLesson, saveRight } = await setUp();
    const done = await addLesson({}, "published", [line({ english: "One." })]);
    await saveRight(done, 0, "one");

    await operator.hideDictationLesson(done);

    expect((await core.dictationCollections(learnerId)).find(({ name }) => name === "Hội thoại")).toMatchObject({
      lessonCount: 0,
      completedCount: 0,
    });
  });

  it("names a Dictation Collection by its slug, and knows none by another", async () => {
    const { core } = await setUp();

    expect(await core.dictationCollection("hoi-thoai")).toEqual({ slug: "hoi-thoai", name: "Hội thoại" });
    expect(await core.dictationCollection("khong-co")).toBeNull();
  });

  it("lists the published lessons of a Collection, easiest first, with how many lines each has", async () => {
    const { core, learnerId, addLesson } = await setUp();
    await addLesson({ title: "The interview", level: "B2" });
    await addLesson({ title: "At the café", level: "A2" }, "published", [line(), line({ english: "Bye." })]);
    await addLesson({ title: "Draft", level: "A1" }, "draft");
    await addLesson({ title: "Hidden", level: "A1" }, "hidden");

    const lessons = await core.dictationLessons(learnerId, "hoi-thoai");

    expect(lessons).toEqual([
      { id: expect.any(String), title: "At the café", artist: null, description: null, level: "A2", lineCount: 2, status: "not-started", percent: 0, completions: 0, runCount: 0, lengthMs: null },
      { id: expect.any(String), title: "The interview", artist: null, description: null, level: "B2", lineCount: 1, status: "not-started", percent: 0, completions: 0, runCount: 0, lengthMs: null },
    ]);
  });

  it("knows no lessons of an unknown Collection", async () => {
    const { core, learnerId } = await setUp();

    expect(await core.dictationLessons(learnerId, "khong-co")).toBeNull();
  });

  it("tells how far the Learner is in each lesson and how many times they completed it", async () => {
    const { core, learnerId, addLesson, saveRight, saveSeen } = await setUp();
    const three = ["One.", "Two.", "Three."].map((english) => line({ english }));
    const begun = await addLesson({ title: "Begun" }, "published", three);
    const completed = await addLesson({ title: "Completed" }, "published", [line({ english: "One." })]);
    const redoing = await addLesson({ title: "Redoing" }, "published", three);
    await saveRight(begun, 0, "one");
    await saveSeen(completed, 0);
    for (const position of [0, 1, 2]) await saveSeen(redoing, position);
    await saveRight(redoing, 0, "one", 2);
    await saveSeen(redoing, 1, 2);

    const lessons = await core.dictationLessons(learnerId, "hoi-thoai");

    expect(lessons!.map(({ title, status, percent, completions }) => ({ title, status, percent, completions }))).toEqual([
      { title: "Begun", status: "in-progress", percent: 33, completions: 0 },
      { title: "Completed", status: "completed", percent: 100, completions: 1 },
      { title: "Redoing", status: "in-progress", percent: 66, completions: 1 },
    ]);
  });

  it("counts the runs of each lesson by every Learner, completed or not", async () => {
    const { core, learnerId, signUp, addLesson, saveRight, saveSeen } = await setUp();
    const two = ["One.", "Two."].map((english) => line({ english }));
    const heard = await addLesson({ title: "Heard" }, "published", two);
    await addLesson({ title: "Unheard" });
    const other = await core.ensureLearner(await signUp("other@example.com"));
    for (const position of [0, 1]) await saveSeen(heard, position);
    await saveRight(heard, 0, "one", 2);
    await core.saveDictationLine(other.id, { lessonId: heard, run: 1, position: 0 }, { outcome: "answer-seen" });

    const counts = async (id: string) =>
      (await core.dictationLessons(id, "hoi-thoai"))!.map(({ title, runCount }) => [title, runCount]);

    expect(await counts(learnerId)).toEqual([["Heard", 3], ["Unheard", 0]]);
    expect(await counts(other.id)).toEqual([["Heard", 3], ["Unheard", 0]]);
  });

  it("tells how long a lesson plays in the Learner's accent, once every line is measured", async () => {
    const { core, learnerId, addLesson } = await setUp();
    await addLesson({}, "published", [line({ english: "One." }), line({ english: "Two." })]);
    const length = async () => (await core.dictationLessons(learnerId, "hoi-thoai"))![0].lengthMs;
    const load = (failing?: string) => async (url: string) => {
      if (failing && url.includes(failing)) throw new Error("No answer");
      return silentMp3(url.includes("/uk/") ? 100 : 50);
    };

    expect(await length()).toBeNull();
    expect(await core.measureDictationAudio(load("/uk/"))).toEqual({ measured: 2, failed: 2 });
    expect(await length()).toBeNull();
    expect(await core.measureDictationAudio(load())).toEqual({ measured: 2, failed: 0 });
    expect(await length()).toBe(4800);
    expect(await core.measureDictationAudio(load())).toEqual({ measured: 0, failed: 0 });
  });

  it("knows how long a lesson plays from the moment its audio is made", async () => {
    const { core, learnerId, addLesson, wordAudio } = await setUp();
    wordAudio.synthesizer.speak = async () => silentMp3(100);
    await addLesson({}, "published", [line({ english: "One." }), line({ english: "Two." })]);

    expect((await core.dictationLessons(learnerId, "hoi-thoai"))![0].lengthMs).toBe(4800);
  });

  it("finds lessons by words of their title in any order, typed with or without accents", async () => {
    const { core, learnerId, addLesson } = await setUp();
    await addLesson({ title: "Hỏi đường đến văn phòng" });
    await addLesson({ title: "Đặt bàn ở nhà hàng" });

    const titles = async (search: string) =>
      (await core.dictationLessons(learnerId, "hoi-thoai", { search }))!.map(({ title }) => title);

    for (const search of ["duong", "ĐƯỜNG", "hỏi   đường".normalize("NFD"), "van phong hoi"]) {
      expect(await titles(search)).toEqual(["Hỏi đường đến văn phòng"]);
    }
  });

  it("finds lessons by a word of their title, whatever its case", async () => {
    const { core, learnerId, addLesson } = await setUp();
    await addLesson({ title: "At the Café" });
    await addLesson({ title: "A café in Paris" });
    await addLesson({ title: "On the bus" });

    const titles = async (search: string) =>
      (await core.dictationLessons(learnerId, "hoi-thoai", { search }))!.map(({ title }) => title);

    expect(await titles("  CAFÉ ")).toEqual(["At the Café", "A café in Paris"]);
    expect(await titles("train")).toEqual([]);
    expect(await titles("")).toHaveLength(3);
  });

  it("filters lessons by level and by status, together with the search", async () => {
    const { core, learnerId, addLesson, saveRight, saveSeen } = await setUp();
    const two = [line({ english: "One." }), line({ english: "Two." })];
    await addLesson({ title: "New café", level: "A1" }, "published", two);
    const begun = await addLesson({ title: "Begun café", level: "A1" }, "published", two);
    const done = await addLesson({ title: "Done café", level: "A1" }, "published", two);
    const doneBus = await addLesson({ title: "Done bus", level: "A1" }, "published", two);
    await addLesson({ title: "Hard café", level: "B2" }, "published", two);
    await saveRight(begun, 0, "one");
    for (const id of [done, doneBus]) {
      await saveSeen(id, 0);
      await saveSeen(id, 1);
    }

    const titles = async (filter: Parameters<typeof core.dictationLessons>[2]) =>
      (await core.dictationLessons(learnerId, "hoi-thoai", filter))!.map(({ title }) => title);

    expect(await titles({ level: "A1" })).toEqual(["New café", "Begun café", "Done café", "Done bus"]);
    expect(await titles({ status: "not-started" })).toEqual(["New café", "Hard café"]);
    expect(await titles({ status: "in-progress" })).toEqual(["Begun café"]);
    expect(await titles({ status: "completed" })).toEqual(["Done café", "Done bus"]);
    expect(await titles({ status: "completed", search: "café" })).toEqual(["Done café"]);
    expect(await titles({ status: "not-started", level: "B2", search: "café" })).toEqual(["Hard café"]);
    expect(await titles({ status: "in-progress", level: "B2" })).toEqual([]);
  });

  it("counts a completed lesson being redone as in progress", async () => {
    const { core, learnerId, addLesson, saveRight } = await setUp();
    const id = await addLesson({}, "published", [line({ english: "One." }), line({ english: "Two." })]);
    await saveRight(id, 0, "one");
    await saveRight(id, 1, "two");
    await saveRight(id, 0, "one", 2);

    const status = async (filter: "in-progress" | "completed") =>
      (await core.dictationLessons(learnerId, "hoi-thoai", { status: filter }))!.length;

    expect(await status("in-progress")).toBe(1);
    expect(await status("completed")).toBe(0);
  });
});

describe("Carrying on with unfinished Dictation Lessons", () => {
  it("lists the lessons under way, latest first, with how far the Learner is", async () => {
    const { core, clock, learnerId, addLesson, saveRight, saveSeen } = await setUp();
    const two = [line({ english: "One." }), line({ english: "Two." })];
    const older = await addLesson({ title: "Older", level: "A1" }, "published", two);
    const newer = await addLesson({ title: "Newer", level: "B1" }, "published", [...two, line({ english: "Three." }), line({ english: "Four." })]);
    const completed = await addLesson({ title: "Completed" }, "published", [line({ english: "One." })]);
    await addLesson({ title: "Not begun" });

    await saveRight(newer, 0, "one");
    clock.set(new Date("2026-12-10T09:00:00Z"));
    await saveRight(older, 0, "one");
    await saveSeen(completed, 0);
    clock.set(new Date("2026-12-10T10:00:00Z"));
    await saveSeen(newer, 3);

    expect(await core.unfinishedDictationLessons(learnerId)).toEqual([
      { id: newer, title: "Newer", level: "B1", collection: { slug: "hoi-thoai", name: "Hội thoại" }, percent: 50 },
      { id: older, title: "Older", level: "A1", collection: { slug: "hoi-thoai", name: "Hội thoại" }, percent: 50 },
    ]);
  });

  it("lists a completed lesson being redone, but not a hidden one", async () => {
    const { core, operator, learnerId, addLesson, saveRight } = await setUp();
    const two = [line({ english: "One." }), line({ english: "Two." })];
    const redoing = await addLesson({ title: "Redoing" }, "published", two);
    const hidden = await addLesson({ title: "Hidden" }, "published", two);
    await saveRight(redoing, 0, "one");
    await saveRight(redoing, 1, "two");
    await saveRight(redoing, 0, "one", 2);
    await saveRight(hidden, 0, "one");

    await operator.hideDictationLesson(hidden);

    expect((await core.unfinishedDictationLessons(learnerId)).map(({ title }) => title)).toEqual(["Redoing"]);
  });

  it("lists none for a Learner with nothing under way", async () => {
    const { core, learnerId } = await setUp();

    expect(await core.unfinishedDictationLessons(learnerId)).toEqual([]);
  });
});

describe("Opening a Dictation Lesson", () => {
  it("gives a published lesson with its lines in order", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const colour = { phrase: "colour", spelling: "color" };
    const id = await addLesson({ title: "At the café", level: "A2" }, "published", [
      line({
        english: "Nice colour.",
        vietnamese: "Màu đẹp.",
        acceptedSpellings: [colour],
        pronunciations: [{ word: "colour", uk: "ˈkʌlə", us: "ˈkʌlɚ" }],
      }),
      line({ speaker: "Ben", english: "Bye, Siobhan.", vietnamese: "Tạm biệt, Siobhan." }),
    ]);

    expect(await core.openDictationLesson(learnerId, id)).toEqual({
      id,
      accent: "uk",
      title: "At the café",
      song: null,
      level: "A2",
      collection: { slug: "hoi-thoai", name: "Hội thoại" },
      lines: [
        {
          position: 0,
          speaker: "Anna",
          english: "Nice colour.",
          vietnamese: "Màu đẹp.",
          acceptedSpellings: [colour],
          pronunciations: {
            colour: { uk: { ipa: "ˈkʌlə", audio: expect.any(String) }, us: { ipa: "ˈkʌlɚ", audio: expect.any(String) } },
          },
          audio: expect.any(String),
          clip: null,
          grammar: [],
          note: "",
        },
        {
          position: 1,
          speaker: "Ben",
          english: "Bye, Siobhan.",
          vietnamese: "Tạm biệt, Siobhan.",
          acceptedSpellings: [],
          pronunciations: {},
          audio: expect.any(String),
          clip: null,
          grammar: [],
          note: "",
        },
      ],
      progress: { run: 1, completions: 0, outcomes: [null, null] },
      nextLessonId: null,
    });
  });

  it("gives how each word is said in both accents, once for each word of the line", async () => {
    const { core, learnerId, addLesson, heard } = await setUp();
    const id = await addLesson({}, "published", [
      line({
        english: "It doesn't snow.",
        pronunciations: [
          { word: "It", uk: "ɪt", us: "ɪt" },
          { word: "doesn't", uk: "ˈdʌznt", us: "ˈdʌzənt" },
          { word: "doesn't", uk: "dʌz", us: "dʌz" },
          { word: "snow", uk: "snəʊ", us: "" },
          { word: "rain", uk: "reɪn", us: "reɪn" },
        ],
      }),
    ]);
    const said = Object.entries((await core.openDictationLesson(learnerId, id))!.lines[0].pronunciations).map(
      ([word, { uk, us }]) => [word, uk.ipa, heard(uk.audio), us.ipa, heard(us.audio)],
    );

    expect(said).toEqual([
      ["it", "ɪt", "uk:It", "ɪt", "us:It"],
      ["doesnt", "ˈdʌznt", "uk:doesn't", "ˈdʌzənt", "us:doesn't"],
    ]);
  });

  it("keeps how the words still in a line are said when an Operator changes its English", async () => {
    const { core, learnerId, operator, addLesson } = await setUp();
    const id = await addLesson({}, "draft", [
      line({
        english: "Nice colour.",
        pronunciations: [
          { word: "nice", uk: "naɪs", us: "naɪs" },
          { word: "colour", uk: "ˈkʌlə", us: "ˈkʌlɚ" },
        ],
      }),
    ]);

    await operator.editDictationLine(id, 0, line({ english: "What a colour." }));
    await operator.generateDictationAudio(id);
    await operator.publishDictationLesson(id);

    expect((await core.openDictationLesson(learnerId, id))!.lines[0].pronunciations).toEqual({
      colour: { uk: { ipa: "ˈkʌlə", audio: expect.any(String) }, us: { ipa: "ˈkʌlɚ", audio: expect.any(String) } },
    });
  });

  it("says the lines in the accent the Learner chose", async () => {
    const { core, learnerId, addLesson, heard } = await setUp();
    const id = await addLesson({}, "published", [line({ english: "Bye.", voice: "male" })]);
    const says = async () => heard((await core.openDictationLesson(learnerId, id))!.lines[0].audio);

    await core.setAccent(learnerId, "uk");
    expect(await says()).toBe("uk:male:Bye.");

    await core.setAccent(learnerId, "us");
    expect(await says()).toBe("us:male:Bye.");
  });

  it("tells the published lesson after it in its Collection", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const last = await addLesson({ level: "B2" });
    const first = await addLesson({ level: "A1" });
    const second = await addLesson({ level: "A2" });
    await addLesson({ level: "B1" }, "hidden");
    const next = async (id: string) => (await core.openDictationLesson(learnerId, id))!.nextLessonId;

    expect(await next(first)).toBe(second);
    expect(await next(second)).toBe(last);
    expect(await next(last)).toBeNull();
  });

  it("does not open a draft, a hidden or an unknown lesson", async () => {
    const { core, learnerId, addLesson } = await setUp();

    expect(await core.openDictationLesson(learnerId, await addLesson({}, "draft"))).toBeNull();
    expect(await core.openDictationLesson(learnerId, await addLesson({}, "hidden"))).toBeNull();
    expect(await core.openDictationLesson(learnerId, randomUUID())).toBeNull();
  });
});

describe("Keeping a Dictation Run", () => {
  it("keeps a line typed right, as Dictation grades it, for the next visit", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const lessonId = await addLesson({}, "published", [line({ english: "It's Anna." }), line({ english: "Bye." })]);

    const { xp, ...saved } = (await core.saveDictationLine(
      learnerId,
      { lessonId, run: 1, position: 0 },
      { outcome: "typed-right", typed: "its anna" },
    ))!;

    expect(saved).toEqual({ run: 1, completions: 0, outcomes: ["typed-right", null] });
    expect(xp).toBe(0);
    expect((await core.openDictationLesson(learnerId, lessonId))!.progress).toEqual(saved);
  });

  it("refuses a line typed wrong as typed right", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const lessonId = await addLesson({}, "published", [line({ english: "It's Anna." })]);

    await expect(
      core.saveDictationLine(
        learnerId,
        { lessonId, run: 1, position: 0 },
        { outcome: "typed-right", typed: "it is anna" },
      ),
    ).rejects.toThrow(DictationLineNotRightError);

    expect((await core.openDictationLesson(learnerId, lessonId))!.progress.outcomes).toEqual([null]);
  });

  it("keeps the first outcome of a line", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two.", "Three."]);

    await saveSeen(0);
    await saveRight(0, "one");
    await saveRight(1, "two");
    await saveSeen(1);

    expect((await progress()).outcomes).toEqual(["answer-seen", "typed-right", null]);
  });

  it("leaves the lines jumped over not done", async () => {
    const { saveRight, progress } = await startLesson(["One.", "Two.", "Three."]);

    await saveRight(2, "three");

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: [null, null, "typed-right"] });
  });

  it("completes the run once no line is left", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two."]);

    await saveRight(1, "two");
    expect(await saveSeen(0)).toMatchObject({ run: 1, completions: 1, outcomes: ["answer-seen", "typed-right"] });

    expect(await progress()).toEqual({ run: 1, completions: 1, outcomes: ["answer-seen", "typed-right"] });
  });

  it("has every line typed, the same words twice too, as only a song has repeated lines", async () => {
    const { saveRight, progress } = await startLesson(["Run!", "run."]);

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: [null, null] });
    expect(await saveRight(0, "run")).toMatchObject({ completions: 0, outcomes: ["typed-right", null] });
    expect(await saveRight(1, "run")).toMatchObject({ completions: 1, outcomes: ["typed-right", "typed-right"] });
  });

  it("redoes the whole lesson in a new run, and counts it once completed again", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two."]);
    await saveSeen(0);
    await saveSeen(1);

    await saveRight(0, "one", 2);
    expect(await progress()).toEqual({ run: 2, completions: 1, outcomes: ["typed-right", null] });

    await saveRight(1, "two", 2);
    expect(await progress()).toEqual({ run: 2, completions: 2, outcomes: ["typed-right", "typed-right"] });
  });

  it("begins no new run when a line of a completed one is saved again", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One."]);
    const { xp, ...saved } = (await saveRight(0, "one"))!;
    expect(xp).toBe(3);

    expect(await saveRight(0, "one")).toEqual({ ...saved, xp: 0 });
    expect(await saveSeen(0)).toEqual({ ...saved, xp: 0 });
    expect(await progress()).toEqual(saved);
  });

  it("saves nothing in a completed run once the next is under way, and tells of that one", async () => {
    const { saveRight, saveSeen, progress } = await startLesson(["One.", "Two."]);
    await saveRight(0, "one");
    await saveRight(1, "two");
    const underWay = await saveRight(0, "one", 2);

    expect(await saveSeen(1, 1)).toEqual(underWay);
    expect(await progress()).toEqual({ run: 2, completions: 1, outcomes: ["typed-right", null] });
  });

  it("refuses a run other than the one under way or the next", async () => {
    const { saveRight, progress } = await startLesson(["One.", "Two."]);

    await expect(saveRight(0, "one", 2)).rejects.toThrow("Cannot begin run 2");
    await expect(saveRight(0, "one", 0)).rejects.toThrow("Cannot begin run 0");
    await saveRight(0, "one");
    await expect(saveRight(1, "two", 2)).rejects.toThrow("Cannot begin run 2");

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: ["typed-right", null] });
  });

  it("keeps the progress of a lesson hidden and published again, but saves nothing while it is hidden", async () => {
    const { operator, lessonId, saveRight, progress } = await startLesson(["One.", "Two."]);
    await saveRight(0, "one");

    await operator.hideDictationLesson(lessonId);
    expect(await saveRight(1, "two")).toBeNull();
    await operator.publishDictationLesson(lessonId);

    expect(await progress()).toEqual({ run: 1, completions: 0, outcomes: ["typed-right", null] });
  });

  it("knows no line past the end of the lesson", async () => {
    const { saveSeen } = await startLesson(["One."]);

    await expect(saveSeen(1)).rejects.toThrow("No Dictation Line at position 1");
  });

  it("keeps each Learner's run apart", async () => {
    const { core, signUp, lessonId, saveRight } = await startLesson(["One.", "Two."]);
    const other = await core.ensureLearner(await signUp("other@example.com"));

    await saveRight(0, "one");

    expect((await core.openDictationLesson(other.id, lessonId))!.progress.outcomes).toEqual([null, null]);
  });

  it("changes neither the Streak nor the Studied Days", async () => {
    const { core, learnerId, saveRight } = await startLesson(["One."]);
    const before = await core.progress(learnerId);

    await saveRight(0, "one");

    expect(await core.progress(learnerId)).toEqual(before);
  });
});

/** A Learner with a published lesson of these lines open. */
describe("Keeping Line Notes", () => {
  it("keeps a Learner's note on a line, trimmed, for the next visit", async () => {
    const { core, learnerId, lessonId, notes } = await startLesson(["One.", "Two."]);

    expect(await core.saveDictationLineNote(learnerId, { lessonId, position: 1 }, "  'two' not 'too'  ")).toBe(true);

    expect(await notes()).toEqual(["", "'two' not 'too'"]);
  });

  it("puts a new note in place of the one before, and drops a blank one", async () => {
    const { core, learnerId, lessonId, notes } = await startLesson(["One."]);
    const save = (text: string) => core.saveDictationLineNote(learnerId, { lessonId, position: 0 }, text);

    await save("first");
    await save("second");
    expect(await notes()).toEqual(["second"]);

    await save("   ");
    expect(await notes()).toEqual([""]);
  });

  it("keeps a note when the lesson is done again", async () => {
    const { core, learnerId, lessonId, notes, saveRight } = await startLesson(["One."]);
    await core.saveDictationLineNote(learnerId, { lessonId, position: 0 }, "easy");
    await saveRight(0, "one");
    await saveRight(0, "one", 2);

    expect(await notes()).toEqual(["easy"]);
  });

  it("shows each Learner only their own notes", async () => {
    const { core, lessonId, notes, signUp } = await startLesson(["One."]);
    const other = await core.ensureLearner(await signUp("other@example.com"));

    await core.saveDictationLineNote(other.id, { lessonId, position: 0 }, "mine");

    expect(await notes()).toEqual([""]);
  });

  it("saves no note on a lesson that is not published", async () => {
    const { core, learnerId, addLesson } = await setUp();
    const lessonId = await addLesson({}, "hidden");

    expect(await core.saveDictationLineNote(learnerId, { lessonId, position: 0 }, "hi")).toBe(false);
  });

  it("refuses a note that is too long", async () => {
    const { core, learnerId, lessonId } = await startLesson(["One."]);

    await expect(
      core.saveDictationLineNote(learnerId, { lessonId, position: 0 }, "a".repeat(LINE_NOTE_MAX_LENGTH + 1)),
    ).rejects.toThrow(LineNoteTooLongError);
  });
});

async function startLesson(english: string[]) {
  const test = await setUp();
  const { core, learnerId } = test;
  const lessonId = await test.addLesson({}, "published", english.map((text) => line({ english: text })));
  return {
    ...test,
    lessonId,
    saveRight: (position: number, typed: string, run = 1) =>
      core.saveDictationLine(learnerId, { lessonId, run, position }, { outcome: "typed-right", typed }),
    saveSeen: (position: number, run = 1) =>
      core.saveDictationLine(learnerId, { lessonId, run, position }, { outcome: "answer-seen" }),
    progress: async () => (await core.openDictationLesson(learnerId, lessonId))!.progress,
    notes: async () => (await core.openDictationLesson(learnerId, lessonId))!.lines.map(({ note }) => note),
  };
}

/** A core with a Learner, and lessons an Operator adds to Hội thoại. */
async function setUp() {
  const fake = createFakeWordAudio();
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  const operator = await test.signInOperator();
  const talk = (await operator.getDictationCollection("hoi-thoai"))!;
  const learner = await test.core.ensureLearner(await test.signUp("learner@example.com"));
  let added = 0;

  /** Adds a lesson a second after the one before, so lessons of a level keep the order they are added in. */
  async function addLesson(
    details: Partial<DictationLessonDetails> = {},
    state: "draft" | "published" | "hidden" = "published",
    lines = [line()],
  ) {
    test.clock.set(new Date(now.getTime() + ++added * 1000));
    const id = await operator.createDictationLesson({
      collectionId: talk.id,
      title: "At the café",
      level: "A2",
      ...details,
    });
    for (const input of lines) await operator.addDictationLine(id, input);
    await operator.generateDictationAudio(id);
    if (state !== "draft") expect(await operator.publishDictationLesson(id)).toEqual({ published: true });
    if (state === "hidden") await operator.hideDictationLesson(id);
    return id;
  }

  const saveRight = (lessonId: string, position: number, typed: string, run = 1) =>
    test.core.saveDictationLine(learner.id, { lessonId, run, position }, { outcome: "typed-right", typed });
  const saveSeen = (lessonId: string, position: number, run = 1) =>
    test.core.saveDictationLine(learner.id, { lessonId, run, position }, { outcome: "answer-seen" });

  return { ...test, ...fake, operator, learnerId: learner.id, addLesson, saveRight, saveSeen };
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
