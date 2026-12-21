import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import * as schema from "@flumii/db/schema";

/**
 * Whether the Learner has the Word `wordId` already: it is their Card, or
 * it is a Library Word with the term and part of speech of one of their
 * Personal Words, which Learn Sessions count as learned.
 */
export function knowsWord(learnerId: string, wordId: AnyPgColumn) {
  return sql<boolean>`(exists (
    select 1 from ${schema.card}
    where ${schema.card.learnerId} = ${learnerId} and ${schema.card.wordId} = ${wordId}
  ) or exists (
    select 1 from "word" "library"
    join "word" "personal"
      on lower("personal"."term") = lower("library"."term")
      and "personal"."part_of_speech" = "library"."part_of_speech"
    where "library"."id" = ${wordId}
          and "library"."learner_id" is null
          and "personal"."learner_id" = ${learnerId}
  ))`;
}
