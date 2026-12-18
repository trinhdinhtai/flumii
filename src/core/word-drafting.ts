import { and, eq, isNull, or, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { AiNotConfiguredError, tryTwice } from "./ai-writing";
import { tidyLine } from "./content-text";
import { DEFINITION_MAX_LENGTH, normalizeTerm, PARTS_OF_SPEECH } from "./curated-deck-file";
import type { Written } from "./passage-writer";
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

/** Thrown when AI failed or gave no usable Word Draft, even when asked twice. */
export class WordDraftFailedError extends Error {
  constructor() {
    super("AI gave no usable Word Draft");
    this.name = "WordDraftFailedError";
  }
}

/** What drafting a term gave: the Word Drafts and what the AI calls cost, in USD. */
export type WordDrafts = { drafts: WordDraft[]; costUsd: number };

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
function checkedDrafts(drafts: WordDraft[], term: string, skip: string[]): WordDraft[] | null {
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
 * gives nothing usable.
 */
export async function writeWordDrafts(
  db: Db,
  writer: WordWriter,
  learnerId: string,
  term: string,
): Promise<WordDrafts> {
  const skip = await partsOfSpeechOf(db, learnerId, term);
  let costUsd = 0;
  const spent = <T>(written: Written<T>) => {
    costUsd += written.costUsd;
    return written.result;
  };
  const drafts = await tryTwice(
    async () => spent(await writer.writeDrafts({ term, skip, max: MAX_WORD_DRAFTS })),
    (written) => checkedDrafts(written, term, skip),
  );
  if (!drafts) throw new WordDraftFailedError();
  return { drafts, costUsd: Math.round(costUsd * 1e6) / 1e6 };
}

export function wordDrafting({ db, wordWriter }: CoreDeps) {
  return {
    /** Whether AI is set up to write Word Drafts. */
    canDraftWords: wordWriter !== undefined,

    /**
     * Word Drafts of `term` written by AI for the Learner to choose from,
     * edit and save as a Personal Word: one per part of speech the library
     * and the Learner do not have yet, for its most common sense. Nothing is
     * saved. Throws WordDraftTermError for a blank or too long term,
     * AiNotConfiguredError without AI and WordDraftFailedError when the AI
     * gives nothing usable.
     */
    async draftWords(learnerId: string, term: string): Promise<WordDrafts> {
      const sought = draftedTerm(term);
      if (!wordWriter) throw new AiNotConfiguredError();
      return writeWordDrafts(db, wordWriter, learnerId, sought);
    },
  };
}
