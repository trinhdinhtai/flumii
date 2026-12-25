import { and, asc, count, eq, isNull } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine, tidyTitle } from "./content-text";
import { DictationLineAudioError, speakDictationLine, TtsNotConfiguredError } from "./dictation-line-audio";
import { dictationWords, findPhrase } from "./dictation-text";
import { checkHighlights, keepHighlights, type GrammarHighlight } from "./grammar-highlight";
import { LEVELS, type Level } from "./passage";
import { SONG_COLLECTION_SLUG, SongCollectionError } from "./song-lesson";
import { songStartProblems } from "./song-timing";
import { ACCENTS } from "./word-audio";

export type DictationLessonState = "draft" | "published" | "hidden";
/** Who wrote a Dictation Lesson: AI, or an Operator by hand. */
export type DictationLessonSource = "ai" | "operator";
/** Whether a Dictation Line is said by a male or a female voice. */
export type DictationVoice = "male" | "female";

export const DICTATION_VOICES = ["female", "male"] as const satisfies readonly DictationVoice[];

/**
 * Another way to write the run of words `phrase` of a Dictation Line that
 * is still right, such as "color" for "colour".
 */
export type AcceptedSpelling = schema.AcceptedSpellingRow;

/** How a word of a Dictation Line is said, in IPA, in a British and an American accent. */
export type WordPronunciation = schema.WordPronunciationRow;

/** What an Operator writes for a Dictation Line. */
export type DictationLineInput = {
  speaker: string;
  voice: DictationVoice;
  english: string;
  vietnamese: string;
  acceptedSpellings: AcceptedSpelling[];
  /**
   * How words of the line are said, as AI or a lesson file gives them.
   * Left out, a line keeps those it has for the words it still has.
   */
  pronunciations?: WordPronunciation[];
};

/** What an Operator writes for a line of a Song Lesson: it has no speaker or voice. */
export type SongLineInput = Pick<DictationLineInput, "english" | "vietnamese" | "acceptedSpellings">;

/**
 * A Dictation Line as an Operator reads it, with its audio URLs, null until
 * made. A line of a Song Lesson has no voice.
 */
export type DictationLine = Omit<DictationLineInput, "voice"> & {
  /** Stays the same when the line is edited or moved. */
  id: string;
  voice: DictationVoice | null;
  position: number;
  pronunciations: WordPronunciation[];
  /** None for a line of a Song Lesson. */
  grammarHighlights: GrammarHighlight[];
  audioUk: string | null;
  audioUs: string | null;
  /** When a line of a Song Lesson starts in its video, in milliseconds; null until marked. */
  startMs: number | null;
};

/** How a Dictation Lesson is filed. */
export type DictationLessonDetails = {
  collectionId: string;
  title: string;
  level: Level;
  /** What it is about, for Learners choosing a lesson; none when left out or blank. */
  description?: string | null;
};

/** The longest description a Dictation Lesson may have: it is one line on its card. */
export const DICTATION_DESCRIPTION_MAX_LENGTH = 120;

export type DictationLessonSummary = {
  id: string;
  title: string;
  level: Level;
  state: DictationLessonState;
  source: DictationLessonSource;
  /** Who sings a Song Lesson; null for every other Dictation Lesson. */
  artist: string | null;
  lineCount: number;
};

export type DictationLesson = {
  id: string;
  title: string;
  description: string | null;
  level: Level;
  state: DictationLessonState;
  source: DictationLessonSource;
  collection: { id: string; slug: string; name: string };
  /** The video and singer of a Song Lesson; null for every other Dictation Lesson. */
  song: { videoId: string; artist: string } | null;
  lines: DictationLine[];
};

/** Why a Dictation Line cannot be saved. */
export type DictationLineProblem =
  | { kind: "blank-phrase"; spelling: string }
  | { kind: "phrase-not-in-line"; phrase: string }
  | { kind: "blank-spelling"; phrase: string }
  /** A line of a published Dictation Lesson must keep this. */
  | { kind: "blank-part"; part: RequiredLineText };

/** Thrown when a Dictation Line's Accepted Spellings do not fit it. */
export class DictationLineError extends Error {
  constructor(public readonly problems: DictationLineProblem[]) {
    super(`The Dictation Line cannot be saved: ${problems.map((p) => p.kind).join(", ")}`);
    this.name = "DictationLineError";
  }
}

const LINE_TEXT = ["speaker", "english", "vietnamese"] as const;
const LINE_PARTS = [...LINE_TEXT, "audioUk", "audioUs"] as const;
/** What a line of a Song Lesson needs: no speaker or audio, but its start in the video (ADR 0009). */
const SONG_LINE_PARTS = ["english", "vietnamese", "startMs"] as const;

/** Words a line of a published Dictation Lesson cannot be without. */
export type RequiredLineText = (typeof LINE_TEXT)[number];

/** A part of a Dictation Line a published Dictation Lesson needs. */
export type DictationLinePart = (typeof LINE_PARTS)[number] | (typeof SONG_LINE_PARTS)[number];

/** Why a Dictation Lesson cannot be published yet. */
export type DictationPublishBlocker =
  | { kind: "no-lines" }
  | { kind: "incomplete-line"; position: number; missing: DictationLinePart[] }
  /** A line of a Song Lesson does not start after the nearest line before it that has a start. */
  | { kind: "start-not-after-previous"; position: number };

export type DictationPublishResult =
  | { published: true }
  | { published: false; reasons: DictationPublishBlocker[] };

/** Thrown when a change only a draft allows is asked of a published or hidden Dictation Lesson. */
export class DictationLessonNotDraftError extends Error {
  constructor() {
    super("Only a draft Dictation Lesson can be changed this way");
    this.name = "DictationLessonNotDraftError";
  }
}

/** Dictation Lesson actions only an Operator may take. Reached through asOperator. */
export function dictationLessonEditing({ db, clock, wordAudio }: CoreDeps) {
  return {
    /** Creates an empty draft Dictation Lesson written by hand. Returns its id. */
    async createDictationLesson(input: DictationLessonDetails): Promise<string> {
      return insertDraftDictationLesson(db, clock.now(), input, "operator", []);
    },

    /**
     * Changes the title, description, level and Collection of the draft `id`. Throws
     * SongCollectionError for a Song Lesson or to move a Lesson into
     * Học qua bài hát.
     */
    async editDictationLessonDetails(id: string, input: DictationLessonDetails): Promise<void> {
      const details = await checkDetails(db, input);
      await db.transaction(async (tx) => {
        await requireDraft(tx, id);
        if (await isSongLesson(tx, id)) throw new SongCollectionError();
        await tx.update(schema.dictationLesson).set(details).where(eq(schema.dictationLesson.id, id));
      });
    },

    /**
     * Changes the title and description of the Dictation Lesson `id`,
     * whatever its state: a Learner's progress does not depend on them.
     */
    async renameDictationLesson(
      id: string,
      { title, description }: Pick<DictationLessonDetails, "title" | "description">,
    ): Promise<void> {
      const renamed = await db
        .update(schema.dictationLesson)
        .set({ title: tidyTitle(title), description: tidyDescription(description) })
        .where(eq(schema.dictationLesson.id, id))
        .returning({ id: schema.dictationLesson.id });
      if (renamed.length === 0) throw new Error(`No Dictation Lesson "${id}"`);
    },

    /**
     * Publishes the draft or hidden Dictation Lesson `id` when it has at
     * least one line and every line has its speaker, English, translation
     * and audio in both accents. A Song Lesson needs no speaker or audio
     * instead, but every line needs its start, each later than the one
     * before. Otherwise returns every reason it cannot be published yet.
     * A published Lesson stays as it is.
     */
    async publishDictationLesson(id: string): Promise<DictationPublishResult> {
      return db.transaction(async (tx) => {
        // Locked so the draft cannot change while it is checked.
        const [row] = await tx
          .select({
            state: schema.dictationLesson.state,
            publishedAt: schema.dictationLesson.publishedAt,
            videoId: schema.dictationLesson.youtubeVideoId,
          })
          .from(schema.dictationLesson)
          .where(eq(schema.dictationLesson.id, id))
          .for("update");
        if (!row) throw new Error(`No Dictation Lesson "${id}"`);
        if (row.state === "published") return { published: true };

        const lines = await readLines(tx, id);
        const reasons = publishBlockers(lines, row.videoId !== null);
        if (reasons.length > 0) return { published: false, reasons };

        await tx
          .update(schema.dictationLesson)
          // Published again after hiding, it keeps the date it was first published.
          .set({ state: "published", publishedAt: row.publishedAt ?? clock.now() })
          .where(eq(schema.dictationLesson.id, id));
        return { published: true };
      });
    },

    /** Hides the published Dictation Lesson `id` from Learners until it is published again. */
    async hideDictationLesson(id: string): Promise<void> {
      const hidden = await db
        .update(schema.dictationLesson)
        .set({ state: "hidden" })
        .where(and(eq(schema.dictationLesson.id, id), eq(schema.dictationLesson.state, "published")))
        .returning({ id: schema.dictationLesson.id });
      if (hidden.length === 0) throw new Error("Only a published Dictation Lesson can be hidden");
    },

    /** Deletes the draft `id` with its lines. */
    async deleteDictationLesson(id: string): Promise<void> {
      await db.transaction(async (tx) => {
        await requireDraft(tx, id);
        await tx.delete(schema.dictationLesson).where(eq(schema.dictationLesson.id, id));
      });
    },

    /** The Dictation Lessons of a Collection, easiest level first, then oldest first. */
    async listDictationLessons(collectionId: string): Promise<DictationLessonSummary[]> {
      return db
        .select({
          id: schema.dictationLesson.id,
          title: schema.dictationLesson.title,
          level: schema.dictationLesson.level,
          state: schema.dictationLesson.state,
          source: schema.dictationLesson.source,
          artist: schema.dictationLesson.artist,
          lineCount: count(schema.dictationLine.id),
        })
        .from(schema.dictationLesson)
        .leftJoin(schema.dictationLine, eq(schema.dictationLine.lessonId, schema.dictationLesson.id))
        .where(eq(schema.dictationLesson.collectionId, collectionId))
        .groupBy(schema.dictationLesson.id)
        .orderBy(asc(schema.dictationLesson.level), asc(schema.dictationLesson.createdAt));
    },

    /** The Dictation Lesson `id` with its lines in order, or null when there is none. */
    async getDictationLesson(id: string): Promise<DictationLesson | null> {
      const [row] = await db
        .select({
          id: schema.dictationLesson.id,
          title: schema.dictationLesson.title,
          description: schema.dictationLesson.description,
          level: schema.dictationLesson.level,
          state: schema.dictationLesson.state,
          source: schema.dictationLesson.source,
          videoId: schema.dictationLesson.youtubeVideoId,
          artist: schema.dictationLesson.artist,
          collection: {
            id: schema.dictationCollection.id,
            slug: schema.dictationCollection.slug,
            name: schema.dictationCollection.name,
          },
        })
        .from(schema.dictationLesson)
        .innerJoin(
          schema.dictationCollection,
          eq(schema.dictationCollection.id, schema.dictationLesson.collectionId),
        )
        .where(eq(schema.dictationLesson.id, id));
      if (!row) return null;
      const { videoId, artist, ...lesson } = row;
      const lines = (await readLines(db, id)).map(toLine);
      return { ...lesson, song: videoId ? { videoId, artist: artist ?? "" } : null, lines };
    },

    /**
     * Adds a line at the end of the draft `lessonId`. Throws
     * DictationLineError when an Accepted Spelling does not fit its
     * English, and SongCollectionError for a Song Lesson. Blank fields are kept: they only stop the draft being
     * published.
     */
    async addDictationLine(lessonId: string, input: DictationLineInput): Promise<void> {
      const line = checkLine(input);
      if (await isSongLesson(db, lessonId)) throw new SongCollectionError();
      await changeDraftLines(db, lessonId, (lines) => {
        lines.push({ ...line, pronunciations: line.pronunciations ?? [], grammarHighlights: [], audioUk: null, audioUs: null, startMs: null });
      });
    },

    /**
     * Replaces the line at `position` of `lessonId`, checked as
     * addDictationLine checks it. In a draft, changing its English or voice
     * drops its audio. In a published or hidden Lesson the line is changed
     * in place and must keep its speaker, English and translation; new
     * English or voice gets new audio first, and a DictationLineAudioError
     * leaves the line as it was. Grammar Highlights whose phrases are no
     * longer in its English are deleted and returned; the others stay.
     */
    async editDictationLine(
      lessonId: string,
      position: number,
      input: DictationLineInput,
    ): Promise<{ dropped: GrammarHighlight[] }> {
      const line = checkLine(input);
      if (await isSongLesson(db, lessonId)) throw new SongCollectionError();
      if ((await lessonState(db, lessonId)) !== "draft") {
        return { dropped: await editPublishedLine({ db, wordAudio }, lessonId, position, line) };
      }
      let dropped: GrammarHighlight[] = [];
      await changeDraftLines(db, lessonId, (lines) => {
        requirePosition(lines, position);
        const old = lines[position];
        // Audio says the English in the voice: change either and it is wrong.
        const heard = old.english === line.english && old.voice === line.voice;
        const changed = { ...old, ...line, ...(heard ? {} : { audioUk: null, audioUs: null }) };
        const grammar = keepHighlights(changed.english, old.grammarHighlights);
        dropped = grammar.dropped;
        lines[position] = {
          ...changed,
          pronunciations: wordsOf(changed.english, changed.pronunciations),
          grammarHighlights: grammar.kept,
        };
      });
      return { dropped };
    },

    /**
     * Replaces the Grammar Highlights of the line `lineId` of
     * `lessonId`, wherever it has moved and whatever the lesson's state,
     * leaving its words, its audio and the Learners' work on it as they are. Throws GrammarHighlightError when
     * they break a rule a content file keeps, and SongCollectionError for a
     * Song Lesson. A lesson given or losing some counts as filled, so an
     * import never brings back what an Operator deleted.
     */
    async setGrammarHighlights(lessonId: string, lineId: string, input: GrammarHighlight[]): Promise<void> {
      if (await isSongLesson(db, lessonId)) throw new SongCollectionError();
      await db.transaction(async (tx) => {
        // Locks the lesson against an import and other Operators, whose
        // Grammar Highlights count towards its most, but not against Learners.
        await tx
          .select({ id: schema.dictationLesson.id })
          .from(schema.dictationLesson)
          .where(eq(schema.dictationLesson.id, lessonId))
          .for("no key update");
        const lines = await tx
          .select()
          .from(schema.dictationLine)
          .where(eq(schema.dictationLine.lessonId, lessonId))
          .orderBy(asc(schema.dictationLine.position))
          // A published line is changed without locking its lesson: its English must stay as checked.
          .for("no key update");
        const line = lines.find(({ id }) => id === lineId);
        if (!line) throw new Error(`No Dictation Line "${lineId}" in the lesson`);
        const old = line.grammarHighlights;
        const grammarHighlights = checkHighlights(line.english, input, lines.filter((other) => other !== line));
        await tx.update(schema.dictationLine).set({ grammarHighlights }).where(eq(schema.dictationLine.id, lineId));
        if (old.length === 0 && grammarHighlights.length === 0) return;
        await tx
          .update(schema.dictationLesson)
          .set({ grammarFilled: true })
          .where(eq(schema.dictationLesson.id, lessonId));
      });
    },

    /**
     * Replaces the English, translation and Accepted Spellings of the line
     * at `position` of the draft Song Lesson `lessonId`, checked as
     * addDictationLine checks them. Throws SongCollectionError for any
     * other Dictation Lesson.
     */
    async editSongLine(lessonId: string, position: number, input: SongLineInput): Promise<void> {
      const line = checkLineText(input);
      if (!(await isSongLesson(db, lessonId))) throw new SongCollectionError();
      await changeDraftLines(db, lessonId, (lines) => {
        requirePosition(lines, position);
        const changed = { ...lines[position], ...line };
        lines[position] = { ...changed, pronunciations: wordsOf(changed.english, changed.pronunciations) };
      });
    },

    /**
     * Marks when each line of the draft Song Lesson `lessonId` starts in its
     * video, in milliseconds, one start for each line in order; null
     * clears a mark. Starts out of order are kept: they only stop the
     * Lesson being published. Throws SongCollectionError for any other
     * Dictation Lesson.
     */
    async setSongLineStarts(lessonId: string, startsMs: readonly (number | null)[]): Promise<void> {
      for (const startMs of startsMs) {
        if (startMs !== null && !(Number.isSafeInteger(startMs) && startMs >= 0)) {
          throw new Error(`A line cannot start at ${startMs} ms`);
        }
      }
      if (!(await isSongLesson(db, lessonId))) throw new SongCollectionError();
      await changeDraftLines(db, lessonId, (lines) => {
        if (lines.length !== startsMs.length) {
          throw new Error(`${startsMs.length} starts were given for ${lines.length} lines`);
        }
        lines.forEach((line, i) => (line.startMs = startsMs[i]));
      });
    },

    /** Removes the line at `position` of the draft `lessonId`; later lines move up. */
    async removeDictationLine(lessonId: string, position: number): Promise<void> {
      await changeDraftLines(db, lessonId, (lines) => {
        requirePosition(lines, position);
        lines.splice(position, 1);
      });
    },

    /** Moves the line at `from` of the draft `lessonId` to `to`, shifting the lines between. */
    async moveDictationLine(lessonId: string, from: number, to: number): Promise<void> {
      await changeDraftLines(db, lessonId, (lines) => {
        requirePosition(lines, from);
        requirePosition(lines, to);
        const [moving] = lines.splice(from, 1);
        lines.splice(to, 0, moving);
      });
    },
  };
}

/**
 * Saves a draft Dictation Lesson with `lines`, checked as addDictationLine
 * checks them, all or nothing. Returns its id.
 */
export async function insertDraftDictationLesson(
  db: Db,
  now: Date,
  input: DictationLessonDetails,
  source: DictationLessonSource,
  lines: DictationLineInput[],
): Promise<string> {
  const details = await checkDetails(db, input);
  const checked = lines.map(checkLine);
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(schema.dictationLesson)
      .values({ ...details, state: "draft", source, createdAt: now })
      .returning({ id: schema.dictationLesson.id });
    if (checked.length > 0) {
      await tx
        .insert(schema.dictationLine)
        .values(checked.map((line, position) => ({ ...line, lessonId: created.id, position })));
    }
    return created.id;
  });
}

async function checkDetails(db: Db, input: DictationLessonDetails) {
  const title = tidyTitle(input.title);
  if (!LEVELS.includes(input.level)) throw new Error(`No level "${input.level}"`);
  const [collection] = await db
    .select({ slug: schema.dictationCollection.slug })
    .from(schema.dictationCollection)
    .where(eq(schema.dictationCollection.id, input.collectionId));
  if (!collection) throw new Error(`No Dictation Collection "${input.collectionId}"`);
  // Song Lessons are made only by createSongLesson.
  if (collection.slug === SONG_COLLECTION_SLUG) throw new SongCollectionError();
  return { collectionId: input.collectionId, title, level: input.level, description: tidyDescription(input.description) };
}

/** A description tidied as by tidyLine, or null when nothing is left. Throws when it is too long. */
export function tidyDescription(description: string | null | undefined): string | null {
  const tidied = tidyLine(description ?? "");
  if (tidied.length > DICTATION_DESCRIPTION_MAX_LENGTH) {
    throw new Error(`A description has at most ${DICTATION_DESCRIPTION_MAX_LENGTH} characters`);
  }
  return tidied || null;
}

/**
 * `input` tidied. Throws DictationLineError listing every Accepted
 * Spelling that does not fit the English line.
 */
export function checkLine(input: DictationLineInput): DictationLineInput {
  if (!DICTATION_VOICES.includes(input.voice)) throw new Error(`No voice "${input.voice}"`);
  const { english, vietnamese, acceptedSpellings } = checkLineText(input);
  return {
    speaker: tidyLine(input.speaker),
    voice: input.voice,
    english,
    vietnamese,
    acceptedSpellings,
    ...(input.pronunciations && { pronunciations: wordsOf(english, input.pronunciations) }),
  };
}

/**
 * The words of `input` tidied. Throws DictationLineError listing every
 * Accepted Spelling that does not fit the English line.
 */
function checkLineText(input: SongLineInput): SongLineInput {
  const english = tidyLine(input.english);
  const acceptedSpellings = input.acceptedSpellings.map(({ phrase, spelling }) => ({
    phrase: tidyLine(phrase),
    spelling: tidyLine(spelling),
  }));

  const problems: DictationLineProblem[] = [];
  for (const { phrase, spelling } of acceptedSpellings) {
    if (!phrase) problems.push({ kind: "blank-phrase", spelling });
    else if (findPhrase(english, phrase) < 0) problems.push({ kind: "phrase-not-in-line", phrase });
    else if (!spelling) problems.push({ kind: "blank-spelling", phrase });
  }
  if (problems.length > 0) throw new DictationLineError(problems);
  return { english, vietnamese: tidyLine(input.vietnamese), acceptedSpellings };
}

/**
 * The pronunciations of words `english` has, tidied, one for each word: a
 * word is one as Dictation compares words, and one with a blank accent is
 * left out. AI may give a word the line does not have; it is dropped.
 */
function wordsOf(english: string, pronunciations: WordPronunciation[]): WordPronunciation[] {
  const words = new Set(dictationWords(english));
  const kept = new Map<string, WordPronunciation>();
  for (const { word, uk, us, audioUk, audioUs } of pronunciations) {
    const [key, ...more] = dictationWords(word ?? "");
    const ipa = { uk: tidyLine(uk ?? ""), us: tidyLine(us ?? "") };
    if (!key || more.length > 0 || !words.has(key) || kept.has(key) || !ipa.uk || !ipa.us) continue;
    // A word's audio is the word alone, so it stays right whatever line it is in.
    kept.set(key, { word: key, ...ipa, ...(audioUk && { audioUk }), ...(audioUs && { audioUs }) });
  }
  return [...kept.values()];
}

type LineRow = typeof schema.dictationLine.$inferSelect;

/** Why `lines` of a Dictation Lesson, or of a Song Lesson when `song`, cannot be published yet. */
function publishBlockers(lines: LineRow[], song: boolean): DictationPublishBlocker[] {
  if (lines.length === 0) return [{ kind: "no-lines" }];
  const parts: readonly DictationLinePart[] = song ? SONG_LINE_PARTS : LINE_PARTS;
  const incomplete = lines.flatMap((line) => {
    // A start of 0 is a start: the line begins with the video.
    const missing = parts.filter((part) => (part === "startMs" ? line.startMs === null : !line[part]));
    return missing.length > 0 ? [{ kind: "incomplete-line" as const, position: line.position, missing }] : [];
  });
  if (!song) return incomplete;
  const outOfOrder = songStartProblems(lines.map((line) => line.startMs))
    .filter((problem) => problem.kind === "not-after-previous")
    .map(({ position }) => ({ kind: "start-not-after-previous" as const, position }));
  return [...incomplete, ...outOfOrder].sort((a, b) => a.position - b.position);
}
/** A line being changed; a new one has no id yet. */
type DraftLine = Omit<LineRow, "id" | "lessonId" | "position"> & { id?: string };

/** A stored line as an Operator reads it. */
function toLine(row: LineRow): DictationLine {
  const { id, position, speaker, voice, english, vietnamese, acceptedSpellings, pronunciations, grammarHighlights } = row;
  const { audioUk, audioUs, startMs } = row;
  return {
    id,
    position,
    speaker,
    voice,
    english,
    vietnamese,
    acceptedSpellings,
    pronunciations,
    grammarHighlights,
    audioUk,
    audioUs,
    startMs,
  };
}

function requirePosition(lines: unknown[], position: number) {
  if (!Number.isInteger(position) || !(position in lines)) {
    throw new Error(`No Dictation Line at position ${position}`);
  }
}

/**
 * Throws unless `id` is a draft. Call it in a transaction: it locks the
 * Dictation Lesson so it cannot be published while the draft changes.
 */
async function requireDraft(db: Db, id: string): Promise<void> {
  const [row] = await db
    .select({ state: schema.dictationLesson.state })
    .from(schema.dictationLesson)
    .where(eq(schema.dictationLesson.id, id))
    .for("update");
  if (!row) throw new Error(`No Dictation Lesson "${id}"`);
  if (row.state !== "draft") throw new DictationLessonNotDraftError();
}

/** Whether the Dictation Lesson `id` is a Song Lesson. */
export async function isSongLesson(db: Db, id: string): Promise<boolean> {
  const [row] = await db
    .select({ videoId: schema.dictationLesson.youtubeVideoId })
    .from(schema.dictationLesson)
    .where(eq(schema.dictationLesson.id, id));
  if (!row) throw new Error(`No Dictation Lesson "${id}"`);
  return row.videoId !== null;
}

async function lessonState(db: Db, id: string): Promise<DictationLessonState> {
  const [row] = await db
    .select({ state: schema.dictationLesson.state })
    .from(schema.dictationLesson)
    .where(eq(schema.dictationLesson.id, id));
  if (!row) throw new Error(`No Dictation Lesson "${id}"`);
  return row.state;
}

/**
 * Saves `line` over the line at `position` of the published or hidden
 * Dictation Lesson `lessonId`, in place, so it keeps its id and the
 * Learners' outcomes and Line Notes on it. New English or a new voice
 * needs new audio: it is made in both accents first and saved with the
 * words in one go, so Learners never hear audio that says other words.
 * Returns the Grammar Highlights the new English deleted.
 */
async function editPublishedLine(
  { db, wordAudio }: Pick<CoreDeps, "db" | "wordAudio">,
  lessonId: string,
  position: number,
  line: DictationLineInput,
): Promise<GrammarHighlight[]> {
  const blank = LINE_TEXT.filter((part) => !line[part]);
  if (blank.length > 0) throw new DictationLineError(blank.map((part) => ({ kind: "blank-part", part })));
  // Another Operator may change the line's English or voice meanwhile, or an
  // import give it Grammar Highlights: the save then matches nothing and starts again from the line as it is now.
  for (let attempt = 0; attempt < 3; attempt++) {
    const dropped = await savePublishedLine({ db, wordAudio }, lessonId, position, line);
    if (dropped) return dropped;
  }
  throw new Error(`The Dictation Line at position ${position} kept changing while it was saved`);
}

/** One go of editPublishedLine. Null when the line's English, voice or Grammar Highlights changed before it was saved. */
async function savePublishedLine(
  { db, wordAudio }: Pick<CoreDeps, "db" | "wordAudio">,
  lessonId: string,
  position: number,
  line: DictationLineInput,
): Promise<GrammarHighlight[] | null> {
  const [old] = await db
    .select()
    .from(schema.dictationLine)
    .where(and(eq(schema.dictationLine.lessonId, lessonId), eq(schema.dictationLine.position, position)));
  if (!old) throw new Error(`No Dictation Line at position ${position}`);

  const { speaker, voice, english, vietnamese, acceptedSpellings } = line;
  const heard = old.english === english && old.voice === voice;
  let audio: Partial<Pick<LineRow, "audioUk" | "audioUs">> = {};
  if (!heard) {
    if (!wordAudio) throw new TtsNotConfiguredError();
    const made = await Promise.all(
      ACCENTS.map(async (accent) => {
        try {
          return await speakDictationLine(db, wordAudio, english, accent, voice);
        } catch (error) {
          console.error(`No ${accent} audio for Dictation Line "${english}":`, error);
          return null;
        }
      }),
    );
    const failed = ACCENTS.filter((_, i) => made[i] === null);
    if (failed.length > 0) throw new DictationLineAudioError(failed);
    const [audioUk, audioUs] = made;
    audio = { audioUk, audioUs };
  }
  const { kept, dropped } = keepHighlights(english, old.grammarHighlights);
  const saved = await db
    .update(schema.dictationLine)
    .set({
      speaker,
      voice,
      english,
      vietnamese,
      acceptedSpellings,
      pronunciations: wordsOf(english, line.pronunciations ?? old.pronunciations),
      grammarHighlights: kept,
      ...audio,
    })
    .where(
      and(
        eq(schema.dictationLine.id, old.id),
        // The audio kept or made is right only for the English and voice read above.
        eq(schema.dictationLine.english, old.english),
        old.voice === null ? isNull(schema.dictationLine.voice) : eq(schema.dictationLine.voice, old.voice),
        // Or those given meanwhile would be lost under the ones read above.
        eq(schema.dictationLine.grammarHighlights, old.grammarHighlights),
      ),
    )
    .returning({ id: schema.dictationLine.id });
  return saved.length > 0 ? dropped : null;
}

async function readLines(db: Db, lessonId: string): Promise<LineRow[]> {
  return db
    .select()
    .from(schema.dictationLine)
    .where(eq(schema.dictationLine.lessonId, lessonId))
    .orderBy(asc(schema.dictationLine.position));
}

/**
 * Applies `change` to the lines of the draft `lessonId`, in order, and
 * saves them numbered afresh from 0. Lines keep their ids.
 */
async function changeDraftLines(db: Db, lessonId: string, change: (lines: DraftLine[]) => void) {
  await db.transaction(async (tx) => {
    await requireDraft(tx, lessonId);
    const lines: DraftLine[] = (await readLines(tx, lessonId)).map((row) => {
      const line: Partial<LineRow> = { ...row };
      delete line.lessonId;
      delete line.position;
      return line as DraftLine;
    });
    change(lines);
    await tx.delete(schema.dictationLine).where(eq(schema.dictationLine.lessonId, lessonId));
    if (lines.length === 0) return;
    await tx
      .insert(schema.dictationLine)
      .values(lines.map((line, position) => ({ ...line, lessonId, position })));
  });
}
