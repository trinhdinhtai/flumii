import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { AiNotConfiguredError, tryTwice } from "./ai-writing";
import { DEFINITION_MAX_LENGTH, tidyLine } from "./content-text";
import { normalizeTerm } from "./curated-deck-file";
import { PARTS_OF_SPEECH } from "./part-of-speech";
import { localDate, startOfNextDay } from "./time";
import type { WordDraft, WordWriter } from "./word-writer";

/** The most Word Drafts one request gives: one per part of speech. */
export const MAX_WORD_DRAFTS = 4;

/** The longest term AI is asked to draft. */
export const MAX_DRAFTED_TERM_LENGTH = 50;

/** Thrown when the term to draft is blank or longer than MAX_DRAFTED_TERM_LENGTH. */
export class WordDraftTermError extends Error {
  constructor() {
    super(`A term to draft has 1 to ${MAX_DRAFTED_TERM_LENGTH} characters`);
    this.name = "WordDraftTermError";
  }
}

/** How many times a Learner may have AI draft Words a day, in their timezone. */
export const WORD_DRAFTS_PER_DAY = 30;

/** Thrown when the Learner has had AI draft Words WORD_DRAFTS_PER_DAY times today. */
export class WordDraftLimitError extends Error {
  constructor(
    /** When the Learner's next day starts, and with it new tries. */
    readonly resetsAt: Date,
  ) {
    super(`A Learner has AI draft Words at most ${WORD_DRAFTS_PER_DAY} times a day`);
    this.name = "WordDraftLimitError";
  }
}

/** How many more times the Learner may have AI draft Words today, and when that starts again. */
export type WordDraftAllowance = { remaining: number; resetsAt: Date };

/** Thrown when AI failed or gave no usable Word Draft, even when asked twice. */
export class WordDraftFailedError extends Error {
  constructor() {
    super("AI gave no usable Word Draft");
    this.name = "WordDraftFailedError";
  }
}

/** Thrown when AI answered that it has no Word Draft to write for the term. */
export class WordDraftNoneError extends Error {
  constructor(
    /**
     * The parts of speech the library or the Learner has already: AI found no
     * other. Empty when it knows no such English word at all.
     */
    readonly has: string[],
  ) {
    super("AI has no Word Draft to write for the term");
    this.name = "WordDraftNoneError";
  }
}

/** What drafting a term gave: the Word Drafts and what the AI calls cost, in USD. */
export type WordDrafts = { drafts: WordDraft[]; costUsd: number };

/** WordDrafts and how many more times the Learner may have AI draft Words today. */
export type DraftedWords = WordDrafts & { remaining: number };

const FIELDS = [
  "meaning",
  "ipaUk",
  "ipaUs",
  "example",
  "exampleTranslation",
  "definition",
  "definitionTranslation",
] as const;

/**
 * The drafts that are whole, tidied, of a part of speech not in `skip`, at
 * most one per part of speech and MAX_WORD_DRAFTS in all; null when none is.
 * Each takes `term` as the Learner typed it, unless the AI only changed its
 * case, as for a name.
 */
function checkedDrafts(drafts: WordDraft[] | null, term: string, skip: string[]): WordDraft[] | null {
  const kept = new Map<string, WordDraft>();
  for (const draft of Array.isArray(drafts) ? drafts : []) {
    const text = (value: unknown) => (typeof value === "string" ? tidyLine(value) : "");
    const partOfSpeech = text(draft?.partOfSpeech);
    if (!PARTS_OF_SPEECH.includes(partOfSpeech) || skip.includes(partOfSpeech)) continue;
    if (kept.has(partOfSpeech)) continue;
    const fields = Object.fromEntries(FIELDS.map((field) => [field, text(draft[field])]));
    if (FIELDS.some((field) => !fields[field])) continue;
    if (fields.definition.length > DEFINITION_MAX_LENGTH) continue;
    if (fields.definitionTranslation.length > DEFINITION_MAX_LENGTH) continue;
    const written = normalizeTerm(text(draft.term));
    kept.set(partOfSpeech, {
      ...(fields as Pick<WordDraft, (typeof FIELDS)[number]>),
      term: written.toLowerCase() === term.toLowerCase() ? written : term,
      partOfSpeech,
    });
  }
  return kept.size > 0 ? [...kept.values()].slice(0, MAX_WORD_DRAFTS) : null;
}

/** The parts of speech of `term` among Library Words and the Learner's own. */
async function partsOfSpeechOf(db: Db, learnerId: string, term: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ partOfSpeech: schema.word.partOfSpeech })
    .from(schema.word)
    .where(
      and(
        eq(sql`lower(${schema.word.term})`, term.toLowerCase()),
        or(isNull(schema.word.learnerId), eq(schema.word.learnerId, learnerId)),
      ),
    );
  return rows.map((row) => row.partOfSpeech).sort();
}

/** `term` tidied for drafting. Throws WordDraftTermError when it is blank or too long. */
export function draftedTerm(term: string): string {
  const tidied = normalizeTerm(tidyLine(term.replaceAll("\0", " ")));
  if (!tidied || tidied.length > MAX_DRAFTED_TERM_LENGTH) throw new WordDraftTermError();
  return tidied;
}

/**
 * Asks AI for Word Drafts of `term`, without the parts of speech the
 * library or the Learner has already. Tried once more when the AI fails or
 * gives nothing usable; when its last answer is that there is nothing to
 * write, throws WordDraftNoneError.
 */
export async function writeWordDrafts(
  db: Db,
  writer: WordWriter,
  learnerId: string,
  term: string,
): Promise<WordDrafts> {
  const skip = await partsOfSpeechOf(db, learnerId, term);
  let costUsd = 0;
  let none = false;
  const drafts = await tryTwice(
    async () => {
      none = false;
      const written = await writer.writeDrafts({ term, skip, max: MAX_WORD_DRAFTS });
      costUsd += written.costUsd;
      none = written.result?.length === 0;
      return written.result;
    },
    (written) => checkedDrafts(written, term, skip),
  );
  if (!drafts) throw none ? new WordDraftNoneError(skip) : new WordDraftFailedError();
  return { drafts, costUsd: Math.round(costUsd * 1e6) / 1e6 };
}

/** What `work` gives, or WordDraftFailedError once it took `ms` milliseconds; no limit without. */
async function within<T>(ms: number | undefined, work: Promise<T>): Promise<T> {
  if (ms === undefined) return work;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WordDraftFailedError()), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

export function wordDrafting({ db, clock, wordWriter }: CoreDeps) {
  const use = schema.wordDraftUse;

  /** The Learner's date and when their next one starts, now. */
  async function today(learnerId: string) {
    const [learner] = await db
      .select({ timezone: schema.learner.timezone })
      .from(schema.learner)
      .where(eq(schema.learner.id, learnerId));
    if (!learner) throw new Error(`No Learner "${learnerId}"`);
    const now = clock.now();
    return { day: localDate(now, learner.timezone), resetsAt: startOfNextDay(now, learner.timezone) };
  }

  /**
   * Takes one of the Learner's tries on `day`, in one statement so tries made
   * at once cannot pass the limit. Returns how many are left, or null when
   * none was.
   */
  async function reserve(learnerId: string, day: string): Promise<number | null> {
    const [row] = await db
      .insert(use)
      .values({ learnerId, day, count: 1 })
      .onConflictDoUpdate({
        target: [use.learnerId, use.day],
        set: { count: sql`${use.count} + 1` },
        setWhere: sql`${use.count} < ${WORD_DRAFTS_PER_DAY}`,
      })
      .returning({ count: use.count });
    return row ? WORD_DRAFTS_PER_DAY - row.count : null;
  }

  /** Hands back a try taken on `day`. */
  async function handBack(learnerId: string, day: string) {
    await db
      .update(use)
      .set({ count: sql`${use.count} - 1` })
      .where(and(eq(use.learnerId, learnerId), eq(use.day, day), gt(use.count, 0)));
  }

  return {
    /** Whether AI is set up to write Word Drafts. */
    canDraftWords: wordWriter !== undefined,

    /** How many more times the Learner may have AI draft Words today. */
    async wordDraftAllowance(learnerId: string): Promise<WordDraftAllowance> {
      const { day, resetsAt } = await today(learnerId);
      const [row] = await db
        .select({ count: use.count })
        .from(use)
        .where(and(eq(use.learnerId, learnerId), eq(use.day, day)));
      return { remaining: Math.max(0, WORD_DRAFTS_PER_DAY - (row?.count ?? 0)), resetsAt };
    },

    /**
     * Word Drafts of `term` written by AI for the Learner to choose from,
     * edit and save as a Personal Word: one per part of speech the library
     * and the Learner do not have yet, for its most common sense. Nothing is
     * saved. Each call takes one of the Learner's WORD_DRAFTS_PER_DAY tries
     * of the day, handed back when it fails, as it does when AI takes longer
     * than `limitMs` milliseconds, for a caller that waits no longer.
     *
     * Throws WordDraftTermError for a blank or too long term,
     * AiNotConfiguredError without AI, WordDraftLimitError when no try is
     * left today, WordDraftNoneError when the AI has nothing to write for the
     * term and WordDraftFailedError when it gives nothing usable.
     */
    async draftWords(learnerId: string, term: string, limitMs?: number): Promise<DraftedWords> {
      const sought = draftedTerm(term);
      if (!wordWriter) throw new AiNotConfiguredError();
      const { day, resetsAt } = await today(learnerId);
      const remaining = await reserve(learnerId, day);
      if (remaining === null) throw new WordDraftLimitError(resetsAt);
      try {
        return { ...(await within(limitMs, writeWordDrafts(db, wordWriter, learnerId, sought))), remaining };
      } catch (error) {
        await handBack(learnerId, day);
        throw error;
      }
    },
  };
}
