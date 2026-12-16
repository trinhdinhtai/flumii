import { and, asc, eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import { tidyLine } from "./content-text";
import { knowsWord } from "./known-word";
import { libraryWordFields, visibleTo } from "./library-word";
import { wordLists, type WordListWord } from "./word-list";

/** How many Words a look-up in the Dictionary gives at most. */
export const MAX_LOOK_UP_RESULTS = 30;

/**
 * A Word found in the Dictionary, with the ids of the Learner's Word Lists
 * that hold it, in the order wordLists gives them.
 */
export type DictionaryWord = WordListWord & { listIds: string[] };

/** `text` as the Dictionary looks it up: in lower case, without extra spaces. */
export function soughtTerm(text: string): string {
  // Postgres takes no NUL in a text, and an address may hold one.
  return tidyLine(text.replaceAll("\0", " ")).toLowerCase();
}

export function dictionaries(deps: CoreDeps) {
  const { db } = deps;
  const { listsHoldingWords } = wordLists(deps);
  return {
    /**
     * Looks up `text`, whatever its case and extra spaces, among every
     * Library Word and the Learner's own Personal Words: the term that is
     * exactly it, then terms starting with it, then phrases with a later
     * word starting with it; shorter terms first, then by alphabet. Gives at
     * most MAX_LOOK_UP_RESULTS, and nothing for a blank text.
     */
    async lookUpWords(learnerId: string, text: string): Promise<DictionaryWord[]> {
      const sought = soughtTerm(text);
      if (!sought) return [];
      const term = sql`lower(${schema.word.term})`;
      const rows = await db
        .select({
          ...libraryWordFields,
          owner: schema.word.learnerId,
          learned: knowsWord(learnerId, schema.word.id),
        })
        .from(schema.word)
        // Drizzle names the table of each column only in a query with a join,
        // and knowsWord needs it named.
        .innerJoin(schema.learner, eq(schema.learner.id, learnerId))
        // With a space before both, the text only matches where a word starts.
        // strpos, unlike LIKE, takes % and _ as they are.
        .where(and(visibleTo(learnerId), sql`strpos(' ' || ${term}, ' ' || ${sought}::text) > 0`))
        .orderBy(
          sql`case when ${term} = ${sought} then 0 when starts_with(${term}, ${sought}) then 1 else 2 end`,
          sql`length(${schema.word.term})`,
          asc(term),
          asc(schema.word.partOfSpeech),
        )
        .limit(MAX_LOOK_UP_RESULTS);
      const holding = await listsHoldingWords(
        learnerId,
        rows.map((w) => w.id),
      );
      return rows.map(({ owner, ...word }) => ({
        ...word,
        personal: owner !== null,
        listIds: holding[word.id] ?? [],
      }));
    },
  };
}
