import { desc, eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import { DICTATION_VOICES, insertDraftDictationLesson, type DictationLineInput } from "./dictation-lesson";
import { dictationWords, findPhrase } from "./dictation-text";
import type { Level } from "./passage";
import { AiNotConfiguredError, tryTwice } from "./ai-writing";
import type { Written } from "./passage-writer";
import { SONG_COLLECTION_SLUG, SongCollectionError } from "./song-lesson";
import {
  NARRATOR,
  type DictationBrief,
  type DictationStyle,
  type DictationWriter,
  type WrittenDictationLesson,
} from "./dictation-writer";

/** The most Dictation Lessons one run may draft. */
export const MAX_DICTATION_LESSONS_PER_RUN = 5;

/** How many lines a Dictation Lesson drafted by AI has. */
export const DICTATION_LINES = { min: 10, max: 20 };

/** How many words a line has at each level: short ones for beginners. */
function wordsPerLine(level: Level): { min: number; max: number } {
  return level === "A1" || level === "A2" ? { min: 3, max: 8 } : { min: 1, max: 15 };
}

/** A request for `count` Dictation Lessons of one level in one Collection. */
export type DictationBatch = { collectionId: string; level: Level; count: number };

export type DictationBatchEstimate = {
  count: number;
  lines: { min: number; max: number };
  costUsd: number;
};

/** Thrown when a run asks for fewer than one or more than MAX_DICTATION_LESSONS_PER_RUN Dictation Lessons. */
export class DictationLessonCountError extends Error {
  constructor(count: number) {
    super(`A run drafts 1 to ${MAX_DICTATION_LESSONS_PER_RUN} Dictation Lessons, not ${count}`);
    this.name = "DictationLessonCountError";
  }
}

function requireWriter(writer: DictationWriter | undefined): DictationWriter {
  if (!writer) throw new AiNotConfiguredError();
  return writer;
}

/** The style of each Dictation Collection made with the app, by slug (its slug never changes). */
const STYLES: Record<string, DictationStyle> = {
  "truyen-ngan": "story",
  "hoi-thoai": "conversation",
  "truyen-thieu-nhi": "kids-story",
  toeic: "toeic",
  ielts: "ielts",
  "video-ngau-nhien": "video",
  "tin-tuc": "news",
  ted: "ted",
  toefl: "toefl",
  oet: "oet",
  ipa: "ipa",
  "con-so": "numbers",
  "danh-van-ten": "spelling",
};

/** The brief for `batch`, after checking its count and Collection. */
async function briefFor(db: Db, batch: DictationBatch): Promise<DictationBrief> {
  if (!Number.isInteger(batch.count) || batch.count < 1 || batch.count > MAX_DICTATION_LESSONS_PER_RUN) {
    throw new DictationLessonCountError(batch.count);
  }
  const [collection] = await db
    .select({ name: schema.dictationCollection.name, slug: schema.dictationCollection.slug })
    .from(schema.dictationCollection)
    .where(eq(schema.dictationCollection.id, batch.collectionId));
  if (!collection) throw new Error(`No Dictation Collection "${batch.collectionId}"`);
  // AI does not write lyrics (ADR 0009).
  if (collection.slug === SONG_COLLECTION_SLUG) throw new SongCollectionError();
  return {
    level: batch.level,
    collection: collection.name,
    style: STYLES[collection.slug] ?? "other",
  };
}

/** Drafting Dictation Lessons with AI, only for Operators. Reached through asOperator. */
export function dictationGeneration({ db, clock, dictationWriter }: CoreDeps) {
  return {
    /** Whether AI is set up to draft Dictation Lessons. */
    canGenerateDictationLessons: dictationWriter !== undefined,

    /**
     * What drafting `batch` is expected to cost and give, worked out
     * without calling AI.
     */
    async estimateDictationBatch(batch: DictationBatch): Promise<DictationBatchEstimate> {
      const writer = requireWriter(dictationWriter);
      const brief = await briefFor(db, batch);
      return {
        count: batch.count,
        lines: { min: DICTATION_LINES.min * batch.count, max: DICTATION_LINES.max * batch.count },
        costUsd: writer.estimateCost(brief, batch.count),
      };
    },

    /**
     * Asks AI for `batch.count` different situations, then writes one draft
     * Dictation Lesson per situation, all at once. Each AI call that fails
     * or gives something unusable is tried once more; a Lesson that still
     * fails is counted as missing, and the others are kept. AI never
     * publishes: every Lesson is a draft for an Operator to check. Returns
     * the new drafts' ids and what the AI calls cost.
     */
    async generateDictationLessons(batch: DictationBatch): Promise<DictationDraftResult> {
      const writer = requireWriter(dictationWriter);
      const brief = await briefFor(db, batch);
      const words = wordsPerLine(batch.level);
      let costUsd = 0;
      const spent = <T>(written: Written<T>) => {
        costUsd += written.costUsd;
        return written.result;
      };

      const avoid = await lessonTitles(db, batch.collectionId);
      const scenarios = await tryTwice(
        async () => spent(await writer.planScenarios({ ...brief, count: batch.count, avoid })),
        (planned) => {
          const distinct = new Map<string, string>();
          for (const scenario of planned.map(tidyLine).filter(Boolean)) {
            const key = scenario.toLowerCase();
            if (!distinct.has(key)) distinct.set(key, scenario);
          }
          return distinct.size > 0 ? [...distinct.values()].slice(0, batch.count) : null;
        },
      );

      const created = await Promise.all(
        (scenarios ?? []).map(async (scenario) => {
          const lesson = await tryTwice(
            async () =>
              spent(await writer.writeLesson({ ...brief, scenario, lines: DICTATION_LINES, words })),
            (written) => checkedLesson(written, brief.style, words),
          );
          if (!lesson) return null;
          try {
            return await insertDraftDictationLesson(
              db,
              clock.now(),
              { collectionId: batch.collectionId, level: batch.level, title: lesson.title },
              "ai",
              lesson.lines,
            );
          } catch {
            // A draft that cannot be saved is missing; the run's other
            // drafts and its cost are still reported.
            return null;
          }
        }),
      );
      const ids = created.filter((id) => id !== null);
      return {
        created: ids,
        missing: batch.count - ids.length,
        costUsd: Math.round(costUsd * 1e6) / 1e6,
      };
    },
  };
}

/** How many titles of a Collection's newest Dictation Lessons AI is told to avoid. */
const AVOIDED_TITLES = 50;

/**
 * The titles of the newest Dictation Lessons in the Collection, at every
 * level and in every state, so new ones are about something else.
 */
async function lessonTitles(db: Db, collectionId: string): Promise<string[]> {
  const rows = await db
    .select({ title: schema.dictationLesson.title })
    .from(schema.dictationLesson)
    .where(eq(schema.dictationLesson.collectionId, collectionId))
    .orderBy(desc(schema.dictationLesson.createdAt))
    .limit(AVOIDED_TITLES);
  return rows.map((row) => row.title);
}

/** What one run of generateDictationLessons gave. Not a Dictation Run, which is a Learner's. */
export type DictationDraftResult = {
  /** The new drafts' ids, in the order their situations were planned. */
  created: string[];
  /** How many Dictation Lessons asked for could not be written. */
  missing: number;
  /** What the AI calls that answered cost, in USD. */
  costUsd: number;
};

/**
 * The lesson, tidied, when it has a title, DICTATION_LINES lines and every
 * line a speaker, a voice, a translation and English of `words` words; a
 * conversation must have two speakers and a story, for children or not, a
 * NARRATOR. Otherwise null. A speaker
 * keeps the voice of their first line throughout. Accepted Spellings that
 * do not fit their line are dropped rather than failing the lesson: an
 * Operator can add them back.
 */
function checkedLesson(
  lesson: WrittenDictationLesson,
  style: DictationStyle,
  words: { min: number; max: number },
): { title: string; lines: DictationLineInput[] } | null {
  const title = tidyLine(lesson.title ?? "");
  const written = lesson.lines ?? [];
  if (!title || written.length < DICTATION_LINES.min || written.length > DICTATION_LINES.max) return null;

  const voices = new Map<string, DictationLineInput["voice"]>();
  const lines: DictationLineInput[] = [];
  for (const line of written) {
    const speaker = tidyLine(line.speaker ?? "");
    const english = tidyLine(line.english ?? "");
    const vietnamese = tidyLine(line.vietnamese ?? "");
    const wordCount = dictationWords(english).length;
    if (!speaker || !vietnamese || !DICTATION_VOICES.includes(line.voice)) return null;
    if (wordCount < words.min || wordCount > words.max) return null;
    if (!voices.has(speaker)) voices.set(speaker, line.voice);
    lines.push({
      speaker,
      voice: voices.get(speaker)!,
      english,
      vietnamese,
      acceptedSpellings: (line.acceptedSpellings ?? [])
        .map(({ phrase, spelling }) => ({ phrase: tidyLine(phrase ?? ""), spelling: tidyLine(spelling ?? "") }))
        .filter(({ phrase, spelling }) => spelling && findPhrase(english, phrase) >= 0),
      // Kept for the words the line has: see checkLine.
      pronunciations: line.pronunciations ?? [],
    });
  }
  if (style === "conversation" && voices.size !== 2) return null;
  if ((style === "story" || style === "kids-story") && !voices.has(NARRATOR)) return null;
  return { title, lines };
}
