import { and, asc, eq, max, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import type { LibraryWord } from "./curated-deck";
import type { LibraryWordInput } from "./curated-deck-file";
import {
  isLibraryWord,
  LibraryWordExistsError,
  libraryWordFields,
  sameLibraryWord,
  tidyWord,
} from "./library-word";

/** Thrown when a Word is added to a Curated Deck that has it already. */
export class WordInDeckError extends Error {
  constructor(slug: string) {
    super(`Curated Deck "${slug}" has this Word already`);
    this.name = "WordInDeckError";
  }
}

/**
 * The id of the Curated Deck `slug`, whatever its state. With `lock`, the
 * Deck is locked until the transaction `q` ends, so changes to the order of
 * its Words happen one at a time.
 */
async function deckId(q: Db, slug: string, lock = false): Promise<string> {
  const query = q
    .select({ id: schema.deck.id })
    .from(schema.deck)
    .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.slug, slug)));
  const [deck] = await (lock ? query.for("update") : query);
  if (!deck) throw new Error(`No Curated Deck "${slug}"`);
  return deck.id;
}

/**
 * Adds the Word `wordId` at the end of the Curated Deck `slug`, whose id is
 * `id`. Throws WordInDeckError when the Deck has it already.
 */
async function appendWord(q: Db, slug: string, id: string, wordId: string) {
  const [{ last }] = await q
    .select({ last: max(schema.deckWord.position) })
    .from(schema.deckWord)
    .where(eq(schema.deckWord.deckId, id));
  const added = await q
    .insert(schema.deckWord)
    .values({ deckId: id, wordId, position: (last ?? -1) + 1 })
    .onConflictDoNothing()
    .returning({ wordId: schema.deckWord.wordId });
  if (added.length === 0) throw new WordInDeckError(slug);
}

/**
 * Actions on the Words of Curated Decks only an Operator may take. Reached
 * through asOperator. A Deck only refers to Library Words (ADR 0003), so
 * these never touch anyone's Card.
 */
export function deckWordEditing({ db, clock }: CoreDeps) {
  return {
    /** The Words of the Curated Deck `slug`, whatever its state, in Deck order. */
    async deckWords(slug: string): Promise<LibraryWord[]> {
      const id = await deckId(db, slug);
      return db
        .select(libraryWordFields)
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .where(eq(schema.deckWord.deckId, id))
        .orderBy(asc(schema.deckWord.position));
    },

    /**
     * Adds the Library Word `wordId` at the end of the Curated Deck `slug`.
     * Throws WordInDeckError when the Deck has it already.
     */
    addWordToDeck: (slug: string, wordId: string) =>
      db.transaction(async (tx) => {
        const library = await tx.$count(
          schema.word,
          and(eq(schema.word.id, wordId), isLibraryWord),
        );
        // A Deck lists Library Words only, never a Learner's Personal Word.
        if (library === 0) throw new Error(`No Library Word "${wordId}"`);
        await appendWord(tx, slug, await deckId(tx, slug, true), wordId);
      }),

    /**
     * Writes a new Library Word, tidied, at the end of the Curated Deck
     * `slug`, and returns its id. Throws LibraryWordInputError for blank
     * fields or an unknown part of speech, and LibraryWordExistsError, with
     * the Word to add instead, when the library has the same Word.
     */
    addNewWordToDeck: (slug: string, input: LibraryWordInput) =>
      db.transaction(async (tx) => {
        const word = tidyWord(input);
        const id = await deckId(tx, slug, true);
        const now = clock.now();
        // Skipped when the library has the same Word, written just now too.
        const [created] = await tx
          .insert(schema.word)
          .values({ ...word, createdAt: now, updatedAt: now })
          .onConflictDoNothing()
          .returning({ id: schema.word.id });
        if (!created) {
          const same = await sameLibraryWord(tx, word.term, word.partOfSpeech);
          throw new LibraryWordExistsError(same!);
        }
        await appendWord(tx, slug, id, created.id);
        return created.id;
      }),

    /**
     * Takes the Word `wordId` out of the Curated Deck `slug`, whatever its
     * state. The Word stays in the library and in other Decks, and every
     * Card for it stays as it is. A Word the Deck no longer has is left out
     * already, so nothing happens.
     */
    async removeWordFromDeck(slug: string, wordId: string): Promise<void> {
      const id = await deckId(db, slug);
      await db
        .delete(schema.deckWord)
        .where(
          and(eq(schema.deckWord.deckId, id), eq(schema.deckWord.wordId, wordId)),
        );
    },

    /**
     * Moves the Word `wordId` of the Curated Deck `slug` to `index`, counted
     * from 0 in Deck order; the Words between shift by one. Throws when the
     * Deck has no such Word or no such place.
     */
    moveWordInDeck: (slug: string, wordId: string, index: number) =>
      db.transaction(async (tx) => {
        const id = await deckId(tx, slug, true);
        const rows = await tx
          .select({ wordId: schema.deckWord.wordId })
          .from(schema.deckWord)
          .where(eq(schema.deckWord.deckId, id))
          .orderBy(asc(schema.deckWord.position));
        const order = rows.map((r) => r.wordId);
        const from = order.indexOf(wordId);
        if (from === -1) throw new Error(`Curated Deck "${slug}" has no Word "${wordId}"`);
        if (!Number.isInteger(index) || index < 0 || index >= order.length) {
          throw new Error(`Curated Deck "${slug}" has no place ${index}`);
        }
        order.splice(from, 1);
        order.splice(index, 0, wordId);
        const ids = sql.join(order.map((w) => sql`${w}`), sql`, `);
        await tx
          .update(schema.deckWord)
          .set({
            position: sql`array_position(array[${ids}]::uuid[], ${schema.deckWord.wordId}) - 1`,
          })
          .where(eq(schema.deckWord.deckId, id));
      }),
  };
}
