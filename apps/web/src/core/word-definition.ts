import { and, asc, eq, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { tidyLine } from "./content-text";
import {
  DEFINITION_FIELDS,
  DEFINITION_MAX_LENGTH,
  normalizeTerm,
  sameWordKey,
} from "./curated-deck-file";
import { isLibraryWord } from "./library-word";
import type { Written } from "./passage-writer";

/**
 * A Word whose Definition AI is asked to write, under `key`. Its meaning
 * and example say which sense of the term is meant.
 */
export type DefinitionRequest = {
  key: string;
  term: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
};

/** A Word's Definition in English and in Vietnamese. */
export type Definition = { definition: string; definitionTranslation: string };

/** What AI answers for the Word asked about under `key`, unchecked. */
export type DefinitionAnswer = Definition & { key: string };

/** Writes Definitions with AI; the caller checks what comes back. */
export type DefinitionWriter = {
  /** A Definition for each of `requests`, by its key, and what it cost. */
  writeDefinitions(requests: DefinitionRequest[]): Promise<Written<DefinitionAnswer[]>>;
};

/** How a run of AI Definitions went: Words filled, what was not, and its cost. */
export type DefinitionRun = { filled: number; problems: string[]; costUsd: number };

/** The usual number of Words in one AI call. */
export const DEFINITION_BATCH_SIZE = 40;

/** Each Definition as tidyLine leaves it, or a problem with it. */
function checkAnswer(answer: DefinitionAnswer): Definition | string {
  const tidied = {} as Definition;
  for (const field of DEFINITION_FIELDS) {
    const value = typeof answer[field] === "string" ? tidyLine(answer[field]) : "";
    if (!value) return `${field} is blank`;
    if (value.length > DEFINITION_MAX_LENGTH) {
      return `${field} must be at most ${DEFINITION_MAX_LENGTH} characters`;
    }
    tidied[field] = value;
  }
  return tidied;
}

/** The name a problem with `request` goes by, e.g. "agenda (n)". */
const nameOf = (request: DefinitionRequest) => sameWordKey(request.term, request.partOfSpeech);

/** `requests` in batches of `batchSize`, in order. */
export function definitionBatches(
  requests: DefinitionRequest[],
  batchSize = DEFINITION_BATCH_SIZE,
): DefinitionRequest[][] {
  const batches: DefinitionRequest[][] = [];
  for (let start = 0; start < requests.length; start += batchSize) {
    batches.push(requests.slice(start, start + batchSize));
  }
  return batches;
}

/**
 * `batch` as the AI is asked about it: each Word under a short key, "1" for
 * the first, so the AI echoes the keys back reliably.
 */
export function askedAbout(batch: DefinitionRequest[]): DefinitionRequest[] {
  return batch.map((request, i) => ({ ...request, key: String(i + 1) }));
}

/**
 * The good Definitions among `answers` to `batch`, asked about as
 * askedAbout gives it, by the key of each request in `batch`, and the
 * problems with the rest: an answer blank, too long, about a Word not
 * asked about, or missing.
 */
export function checkDefinitionAnswers(
  batch: DefinitionRequest[],
  answers: DefinitionAnswer[],
): { good: Map<string, Definition>; problems: string[] } {
  const asked = new Map(batch.map((r, i) => [String(i + 1), r]));
  const good = new Map<string, Definition>();
  const problems: string[] = [];
  for (const answer of answers) {
    const request = asked.get(answer.key);
    if (!request) {
      problems.push(`answered about "${answer.key}", which was not asked`);
      continue;
    }
    asked.delete(answer.key);
    const checked = checkAnswer(answer);
    if (typeof checked === "string") problems.push(`${nameOf(request)}: ${checked}`);
    else good.set(request.key, checked);
  }
  problems.push(...[...asked.values()].map((r) => `${nameOf(r)}: no answer`));
  return { good, problems };
}

/** The problem with every Word of `batch`, which the AI failed on. */
export function failedBatch(batch: DefinitionRequest[], error: unknown): string[] {
  const message = error instanceof Error ? error.message : String(error);
  return batch.map((r) => `${nameOf(r)}: the AI failed: ${message}`);
}

/**
 * Asks `writer` for the Definitions of `requests`, `batchSize` Words a call,
 * and hands each batch's good ones to `save`, by request key, as it comes
 * back, so a run cut short keeps what it got. A blank, too long, missing or
 * unasked-for answer, or a batch the AI failed on, is a problem: nothing of
 * it is saved, so the next run asks again.
 */
export async function writeDefinitionsInBatches(
  writer: DefinitionWriter,
  requests: DefinitionRequest[],
  save: (definitions: Map<string, Definition>) => Promise<void> | void,
  { batchSize = DEFINITION_BATCH_SIZE } = {},
): Promise<DefinitionRun> {
  const run: DefinitionRun = { filled: 0, problems: [], costUsd: 0 };
  for (const batch of definitionBatches(requests, batchSize)) {
    let written: Written<DefinitionAnswer[]>;
    try {
      written = await writer.writeDefinitions(askedAbout(batch));
    } catch (error) {
      run.problems.push(...failedBatch(batch, error));
      continue;
    }
    run.costUsd += written.costUsd;
    const { good, problems } = checkDefinitionAnswers(batch, written.result);
    run.problems.push(...problems);
    if (good.size > 0) await save(good);
    run.filled += good.size;
  }
  return run;
}

export function wordDefinitions({ db, clock, definitionWriter }: CoreDeps) {
  const missing = or(eq(schema.word.definition, ""), eq(schema.word.definitionTranslation, ""));
  // Fills only the half that is missing.
  const keep = (column: AnyPgColumn, value: string) =>
    sql`case when ${column} = '' then ${value} else ${column} end`;

  /** Gives the Library Words matching `where` that miss a Definition `definition`. */
  async function fill(where: SQL, { definition, definitionTranslation }: Definition) {
    const filled = await db
      .update(schema.word)
      .set({
        definition: keep(schema.word.definition, definition),
        definitionTranslation: keep(schema.word.definitionTranslation, definitionTranslation),
        updatedAt: clock.now(),
      })
      .where(and(where, isLibraryWord, missing))
      .returning({ id: schema.word.id });
    return filled.length;
  }

  return {
    /**
     * Writes with AI a Definition for every Library Word that has none, or
     * only half of one, or for the first `limit` of them, in batches of
     * `batchSize`; see writeDefinitionsInBatches. Personal Words are never
     * touched. Safe to run again: it only asks for what is still missing.
     */
    async fillLibraryWordDefinitions(
      options: { batchSize?: number; limit?: number } = {},
    ): Promise<DefinitionRun> {
      if (!definitionWriter) throw new Error("No AI is set up to write Definitions");
      const words = await db
        .select({
          key: schema.word.id,
          term: schema.word.term,
          partOfSpeech: schema.word.partOfSpeech,
          meaning: schema.word.meaning,
          example: schema.word.example,
        })
        .from(schema.word)
        .where(and(isLibraryWord, missing))
        .orderBy(asc(schema.word.createdAt), asc(schema.word.term), asc(schema.word.id))
        .limit(options.limit ?? Number.MAX_SAFE_INTEGER);
      return writeDefinitionsInBatches(
        definitionWriter,
        words,
        async (definitions) => {
          for (const [id, definition] of definitions) {
            await fill(eq(schema.word.id, id), definition);
          }
        },
        options,
      );
    },

    /**
     * Gives each Library Word with the term, whatever its case and extra
     * spaces, and part of speech of one of `words` that Word's Definition,
     * tidied, where it has none or only half of one, as written in Curated
     * Deck files. One blank or too long is a problem and is not copied.
     * Personal Words are never touched, and no AI is asked.
     */
    async copyLibraryWordDefinitions(
      words: (Definition & { term: string; partOfSpeech: string })[],
    ): Promise<DefinitionRun> {
      const run: DefinitionRun = { filled: 0, problems: [], costUsd: 0 };
      for (const { term, partOfSpeech, ...definition } of words) {
        const checked = checkAnswer({ key: "", ...definition });
        if (typeof checked === "string") {
          run.problems.push(`${sameWordKey(term, partOfSpeech)}: ${checked}`);
          continue;
        }
        run.filled += await fill(
          and(
            eq(sql`lower(${schema.word.term})`, normalizeTerm(term).toLowerCase()),
            eq(schema.word.partOfSpeech, partOfSpeech),
          )!,
          checked,
        );
      }
      return run;
    },
  };
}
