import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { DEFINITION_MAX_LENGTH, tidyLine } from "./content-text";
import { isUniqueViolation } from "./db-errors";
import { audioKeptFor } from "./word-audio";
import {
  decksListingWord,
  type CuratedDeckSummary,
  type LibraryWord,
} from "./curated-deck";
import {
  DEFINITION_FIELDS,
  normalizeTerm,
  type LibraryWordInput,
} from "./curated-deck-file";
import { PARTS_OF_SPEECH } from "./part-of-speech";

/** Only Library Words, not any Learner's Personal Words. */
export const isLibraryWord = isNull(schema.word.learnerId);

/** Words the Learner may see: Library Words and their own Personal Words. */
export function visibleTo(learnerId: string) {
  return or(isLibraryWord, eq(schema.word.learnerId, learnerId));
}

/** Throws unless the Word `wordId` is one the Learner may learn: see visibleTo. */
export async function checkLearnableWord(q: Db, learnerId: string, wordId: string) {
  if ((await q.$count(schema.word, and(eq(schema.word.id, wordId), visibleTo(learnerId)))) === 0) {
    throw new Error(`No Word "${wordId}" the Learner may learn`);
  }
}

/** The columns of a Library Word, as LibraryWord has them. */
export const libraryWordFields = {
  id: schema.word.id,
  term: schema.word.term,
  partOfSpeech: schema.word.partOfSpeech,
  meaning: schema.word.meaning,
  ipaUk: schema.word.ipaUk,
  ipaUs: schema.word.ipaUs,
  audioUk: schema.word.audioUk,
  audioUs: schema.word.audioUs,
  example: schema.word.example,
  exampleTranslation: schema.word.exampleTranslation,
  definition: schema.word.definition,
  definitionTranslation: schema.word.definitionTranslation,
};

/**
 * A Library Word as an Operator edits it: with every Curated Deck that has
 * it, whatever their state, which an edit changes too, and whether any
 * Learner has a Card for it, which keeps it from being deleted.
 */
export type LibraryWordDetails = {
  word: LibraryWord;
  decks: CuratedDeckSummary[];
  hasCards: boolean;
};

/**
 * Thrown when a Library Word would be written with the term and part of
 * speech of `word`, which the Word Library has already.
 */
export class LibraryWordExistsError extends Error {
  constructor(readonly word: LibraryWord) {
    super(`The Word Library has "${word.term}" (${word.partOfSpeech}) already`);
    this.name = "LibraryWordExistsError";
  }
}

/**
 * Thrown when a Library Word has `fields` left blank, or a part of speech
 * (named in `fields` too) that is not one of PARTS_OF_SPEECH, or Definition
 * fields `tooLong`, over DEFINITION_MAX_LENGTH.
 */
export class LibraryWordInputError extends Error {
  constructor(
    readonly fields: (keyof LibraryWordInput)[],
    readonly tooLong: (typeof DEFINITION_FIELDS)[number][] = [],
  ) {
    super(`A Library Word needs a valid ${[...fields, ...tooLong].join(", ")}`);
    this.name = "LibraryWordInputError";
  }
}

/** Thrown when a Library Word some Learner has a Card for would be deleted. */
export class LibraryWordHasCardsError extends Error {
  constructor() {
    super("Learners have Cards for this Library Word, so it stays");
    this.name = "LibraryWordHasCardsError";
  }
}

const WORD_FIELDS = [
  "term",
  "partOfSpeech",
  "meaning",
  "ipaUk",
  "ipaUs",
  "example",
  "exampleTranslation",
] as const satisfies (keyof LibraryWordInput)[];

/**
 * `input` with each field tidied as by tidyLine. Throws
 * LibraryWordInputError naming every field left blank, a Definition field
 * left out among them, as every Library Word has both (#153); the part of
 * speech when it is not one of PARTS_OF_SPEECH; and a Definition longer
 * than DEFINITION_MAX_LENGTH.
 */
export function tidyWord(input: LibraryWordInput): Required<LibraryWordInput> {
  const fields = [...WORD_FIELDS, ...DEFINITION_FIELDS];
  const word = Object.fromEntries(
    fields.map((field) => [field, tidyLine(input[field] ?? "")]),
  ) as Required<LibraryWordInput>;
  const bad = fields.filter((field) =>
    field === "partOfSpeech"
      ? !PARTS_OF_SPEECH.includes(word.partOfSpeech)
      : word[field] === "",
  );
  const tooLong = DEFINITION_FIELDS.filter((field) => word[field].length > DEFINITION_MAX_LENGTH);
  if (bad.length > 0 || tooLong.length > 0) throw new LibraryWordInputError(bad, tooLong);
  return word;
}

/**
 * The Library Word with the term `term`, whatever its case and extra spaces,
 * and the part of speech `partOfSpeech`, other than `exceptId`, or null when
 * there is none.
 */
export async function sameLibraryWord(
  q: Db,
  term: string,
  partOfSpeech: string,
  exceptId?: string,
): Promise<LibraryWord | null> {
  const [word] = await q
    .select(libraryWordFields)
    .from(schema.word)
    .where(
      and(
        eq(sql`lower(${schema.word.term})`, normalizeTerm(term).toLowerCase()),
        eq(schema.word.partOfSpeech, partOfSpeech),
        isLibraryWord,
        exceptId === undefined ? undefined : ne(schema.word.id, exceptId),
      ),
    );
  return word ?? null;
}

/** Library Word actions only an Operator may take. Reached through asOperator. */
export function libraryWordEditing(deps: CoreDeps) {
  const { db, clock } = deps;
  return {
    /**
     * The Library Word with the term `term`, whatever its case and extra
     * spaces, and the part of speech `partOfSpeech`, or null when there is
     * none: offered instead of writing the same Word again.
     */
    findLibraryWord: (term: string, partOfSpeech: string) =>
      sameLibraryWord(db, term, partOfSpeech),

    /**
     * The Library Word `id` with the Curated Decks that have it, by title,
     * or null when there is none.
     */
    async getLibraryWord(id: string): Promise<LibraryWordDetails | null> {
      const [word] = await db
        .select(libraryWordFields)
        .from(schema.word)
        .where(and(eq(schema.word.id, id), isLibraryWord));
      if (!word) return null;
      const [decks, hasCards] = await Promise.all([
        decksListingWord(deps, id),
        db.$count(schema.card, eq(schema.card.wordId, id)),
      ]);
      return { word, decks, hasCards: hasCards > 0 };
    },

    /**
     * Changes the Library Word `id`, tidied, in every Deck that has it.
     * Throws LibraryWordInputError for blank fields or an unknown part of
     * speech, and LibraryWordExistsError when another Library Word has the
     * new term and part of speech.
     */
    async editLibraryWord(id: string, input: LibraryWordInput): Promise<void> {
      const word = tidyWord(input);
      const same = () => sameLibraryWord(db, word.term, word.partOfSpeech, id);
      const clash = await same();
      if (clash) throw new LibraryWordExistsError(clash);
      const updated = await db
        .update(schema.word)
        .set({
          ...word,
          ...audioKeptFor(word.term),
          updatedAt: clock.now(),
        })
        .where(and(eq(schema.word.id, id), isLibraryWord))
        .returning({ id: schema.word.id })
        .catch(async (error: unknown) => {
          // Another Word got the same term and part of speech just now.
          if (!isUniqueViolation(error)) throw error;
          throw new LibraryWordExistsError((await same())!);
        });
      if (updated.length === 0) throw new Error(`No Library Word "${id}"`);
    },

    /**
     * Deletes the Library Word `id` and takes it out of every Deck that has
     * it. Throws LibraryWordHasCardsError when any Learner has a Card for it,
     * so no one's history is lost. One that is gone already is left as it is.
     */
    deleteLibraryWord: (id: string) =>
      db.transaction(async (tx) => {
        // Locks the Word so no Card for it is made while it is deleted.
        const [word] = await tx
          .select({ id: schema.word.id })
          .from(schema.word)
          .where(and(eq(schema.word.id, id), isLibraryWord))
          .for("update");
        if (!word) return;
        if ((await tx.$count(schema.card, eq(schema.card.wordId, id))) > 0) {
          throw new LibraryWordHasCardsError();
        }
        await tx.delete(schema.deckWord).where(eq(schema.deckWord.wordId, id));
        await tx.delete(schema.word).where(eq(schema.word.id, id));
      }),
  };
}
