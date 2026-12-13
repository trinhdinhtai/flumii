import { and, asc, count, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine, tidyTitle } from "./content-text";
import { dictationWords, findPhrase } from "./dictation-text";
import { LEVELS, type Level } from "./passage";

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

/** A Dictation Line as an Operator reads it, with its audio URLs, null until made. */
export type DictationLine = DictationLineInput & {
  position: number;
  pronunciations: WordPronunciation[];
  audioUk: string | null;
  audioUs: string | null;
};

/** How a Dictation Lesson is filed. */
export type DictationLessonDetails = {
  collectionId: string;
  title: string;
  level: Level;
};

export type DictationLessonSummary = {
  id: string;
  title: string;
  level: Level;
  state: DictationLessonState;
  source: DictationLessonSource;
  lineCount: number;
};

export type DictationLesson = {
  id: string;
  title: string;
  level: Level;
  state: DictationLessonState;
  source: DictationLessonSource;
  collection: { id: string; slug: string; name: string };
  lines: DictationLine[];
};

/** Why a Dictation Line cannot be saved. */
export type DictationLineProblem =
  | { kind: "blank-phrase"; spelling: string }
  | { kind: "phrase-not-in-line"; phrase: string }
  | { kind: "blank-spelling"; phrase: string };

/** Thrown when a Dictation Line's Accepted Spellings do not fit it. */
export class DictationLineError extends Error {
  constructor(public readonly problems: DictationLineProblem[]) {
    super(`The Dictation Line cannot be saved: ${problems.map((p) => p.kind).join(", ")}`);
    this.name = "DictationLineError";
  }
}

const LINE_PARTS = ["speaker", "english", "vietnamese", "audioUk", "audioUs"] as const;

/** A part of a Dictation Line a published Dictation Lesson needs. */
export type DictationLinePart = (typeof LINE_PARTS)[number];

/** Why a Dictation Lesson cannot be published yet. */
export type DictationPublishBlocker =
  | { kind: "no-lines" }
  | { kind: "incomplete-line"; position: number; missing: DictationLinePart[] };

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
export function dictationLessonEditing({ db, clock }: CoreDeps) {
  return {
    /** Creates an empty draft Dictation Lesson written by hand. Returns its id. */
    async createDictationLesson(input: DictationLessonDetails): Promise<string> {
      return insertDraftDictationLesson(db, clock.now(), input, "operator", []);
    },

    /** Changes the title, level and Collection of the draft `id`. */
    async editDictationLessonDetails(id: string, input: DictationLessonDetails): Promise<void> {
      const details = await checkDetails(db, input);
      await db.transaction(async (tx) => {
        await requireDraft(tx, id);
        await tx.update(schema.dictationLesson).set(details).where(eq(schema.dictationLesson.id, id));
      });
    },

    /**
     * Publishes the draft or hidden Dictation Lesson `id` when it has at
     * least one line and every line has its speaker, English, translation
     * and audio in both accents. Otherwise returns every reason it cannot
     * be published yet. A published Lesson stays as it is.
     */
    async publishDictationLesson(id: string): Promise<DictationPublishResult> {
      return db.transaction(async (tx) => {
        // Locked so the draft cannot change while it is checked.
        const [row] = await tx
          .select({ state: schema.dictationLesson.state, publishedAt: schema.dictationLesson.publishedAt })
          .from(schema.dictationLesson)
          .where(eq(schema.dictationLesson.id, id))
          .for("update");
        if (!row) throw new Error(`No Dictation Lesson "${id}"`);
        if (row.state === "published") return { published: true };

        const reasons = publishBlockers(await readLines(tx, id));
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
          level: schema.dictationLesson.level,
          state: schema.dictationLesson.state,
          source: schema.dictationLesson.source,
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
      const lines = (await readLines(db, id)).map(toLine);
      return { ...row, lines };
    },

    /**
     * Adds a line at the end of the draft `lessonId`. Throws
     * DictationLineError when an Accepted Spelling does not fit its
     * English. Blank fields are kept: they only stop the draft being
     * published.
     */
    async addDictationLine(lessonId: string, input: DictationLineInput): Promise<void> {
      const line = checkLine(input);
      await changeDraftLines(db, lessonId, (lines) => {
        lines.push({ ...line, pronunciations: line.pronunciations ?? [], audioUk: null, audioUs: null });
      });
    },

    /**
     * Replaces the line at `position` of the draft `lessonId`, checked as
     * addDictationLine checks it. Changing its English or voice drops its
     * audio.
     */
    async editDictationLine(lessonId: string, position: number, input: DictationLineInput): Promise<void> {
      const line = checkLine(input);
      await changeDraftLines(db, lessonId, (lines) => {
        requirePosition(lines, position);
        const old = lines[position];
        // Audio says the English in the voice: change either and it is wrong.
        const heard = old.english === line.english && old.voice === line.voice;
        const changed = { ...old, ...line, ...(heard ? {} : { audioUk: null, audioUs: null }) };
        lines[position] = { ...changed, pronunciations: wordsOf(changed.english, changed.pronunciations) };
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
    .select({ id: schema.dictationCollection.id })
    .from(schema.dictationCollection)
    .where(eq(schema.dictationCollection.id, input.collectionId));
  if (!collection) throw new Error(`No Dictation Collection "${input.collectionId}"`);
  return { collectionId: input.collectionId, title, level: input.level };
}

/**
 * `input` tidied. Throws DictationLineError listing every Accepted
 * Spelling that does not fit the English line.
 */
export function checkLine(input: DictationLineInput): DictationLineInput {
  if (!DICTATION_VOICES.includes(input.voice)) throw new Error(`No voice "${input.voice}"`);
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

  return {
    speaker: tidyLine(input.speaker),
    voice: input.voice,
    english,
    vietnamese: tidyLine(input.vietnamese),
    acceptedSpellings,
    ...(input.pronunciations && { pronunciations: wordsOf(english, input.pronunciations) }),
  };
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

function publishBlockers(lines: LineRow[]): DictationPublishBlocker[] {
  if (lines.length === 0) return [{ kind: "no-lines" }];
  return lines.flatMap((line) => {
    const missing = LINE_PARTS.filter((part) => !line[part]);
    return missing.length > 0 ? [{ kind: "incomplete-line" as const, position: line.position, missing }] : [];
  });
}
/** A line being changed; a new one has no id yet. */
type DraftLine = Omit<LineRow, "id" | "lessonId" | "position"> & { id?: string };

/** A stored line as an Operator reads it. */
function toLine(row: LineRow): DictationLine {
  const { position, speaker, voice, english, vietnamese, acceptedSpellings, pronunciations, audioUk, audioUs } = row;
  return { position, speaker, voice, english, vietnamese, acceptedSpellings, pronunciations, audioUk, audioUs };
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
