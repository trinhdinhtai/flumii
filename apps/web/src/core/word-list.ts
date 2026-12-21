import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import type { LibraryWord } from "./curated-deck";
import { knowsWord } from "./known-word";
import { libraryWordFields, visibleTo } from "./library-word";

/** The name of the list every Learner always has. */
export const SAVED_LIST_NAME = "Đã lưu";

/** How many lists a Learner may make besides "Đã lưu". */
export const MAX_WORD_LISTS = 20;

/** The longest name a Word List may have, in characters. */
export const MAX_WORD_LIST_NAME = 50;

/** Thrown when a Word List name is blank or too long. */
export class WordListNameError extends Error {
  constructor() {
    super(`A Word List needs a name of at most ${MAX_WORD_LIST_NAME} characters`);
    this.name = "WordListNameError";
  }
}

/** Thrown when the Learner already has MAX_WORD_LISTS lists of their own. */
export class WordListLimitError extends Error {
  constructor() {
    super(`A Learner may make at most ${MAX_WORD_LISTS} Word Lists`);
    this.name = "WordListLimitError";
  }
}

/** A Word List of a Learner, with how many Words it holds and how many they know. */
export type WordListSummary = {
  id: string;
  name: string;
  /** Whether it is "Đã lưu", which cannot be renamed or deleted. */
  saved: boolean;
  wordCount: number;
  /** Its Words the Learner has learned, as the list itself shows them. */
  learnedCount: number;
};

/** Thrown when a Learner acts on a Word List that is not theirs or does not exist. */
export class WordListNotFoundError extends Error {
  constructor() {
    super("The Learner has no such Word List");
    this.name = "WordListNotFoundError";
  }
}

/**
 * A Word in a Word List: whether it is one of the Learner's Personal Words,
 * and whether they have a Card for it.
 */
export type WordListWord = LibraryWord & { personal: boolean; learned: boolean };

/** A Word List of a Learner with its Words, newest saved first. */
export type WordListDetails = {
  id: string;
  name: string;
  saved: boolean;
  words: WordListWord[];
};

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The Learner's list `listId`, or null when it is not theirs or does not exist. */
export async function ownList(q: Db, learnerId: string, listId: string) {
  // An id from a URL may be anything; the database only takes UUIDs.
  if (!UUID.test(listId)) return null;
  const [list] = await q
    .select()
    .from(schema.wordList)
    .where(and(eq(schema.wordList.id, listId), eq(schema.wordList.learnerId, learnerId)));
  return list ?? null;
}

/** Thrown when a Learner tries to rename or delete "Đã lưu". */
export class SavedListError extends Error {
  constructor() {
    super(`"${SAVED_LIST_NAME}" cannot be renamed or deleted`);
    this.name = "SavedListError";
  }
}

/**
 * The Learner's own list `listId`, other than "Đã lưu". Throws
 * WordListNotFoundError or SavedListError otherwise.
 */
async function customList(q: Db, learnerId: string, listId: string) {
  const list = await ownList(q, learnerId, listId);
  if (!list) throw new WordListNotFoundError();
  if (list.kind === "saved") throw new SavedListError();
  return list;
}

/** Thrown when a Word to save is neither a Library Word nor one of the Learner's own. */
export class WordNotFoundError extends Error {
  constructor() {
    super("There is no such Word");
    this.name = "WordNotFoundError";
  }
}

/**
 * Throws WordNotFoundError unless `wordId` is a Library Word or a Personal
 * Word of the Learner `learnerId`: no one saves another Learner's Word.
 */
async function checkWord(q: Db, learnerId: string, wordId: string) {
  const found =
    UUID.test(wordId) &&
    (await q.$count(
      schema.word,
      and(
        eq(schema.word.id, wordId),
        visibleTo(learnerId),
      ),
    )) > 0;
  if (!found) throw new WordNotFoundError();
}

/** How many lists the Learner made, besides "Đã lưu". */
function ownListCount(q: Db, learnerId: string) {
  return q.$count(
    schema.wordList,
    and(eq(schema.wordList.learnerId, learnerId), eq(schema.wordList.kind, "custom")),
  );
}

/** `name` tidied by tidyLine. Throws WordListNameError when blank or too long. */
function tidyName(name: string): string {
  const tidied = tidyLine(name);
  if (!tidied || tidied.length > MAX_WORD_LIST_NAME) throw new WordListNameError();
  return tidied;
}

/** The Learner's "Đã lưu" list, made on first use. */
async function savedListId(q: Db, learnerId: string, now: Date): Promise<string> {
  await q
    .insert(schema.wordList)
    .values({ learnerId, kind: "saved", name: SAVED_LIST_NAME, createdAt: now })
    .onConflictDoNothing();
  const [list] = await q
    .select({ id: schema.wordList.id })
    .from(schema.wordList)
    .where(and(eq(schema.wordList.learnerId, learnerId), eq(schema.wordList.kind, "saved")));
  return list.id;
}

export function wordLists({ db, clock }: CoreDeps) {
  return {
    /** The Learner's Word Lists: "Đã lưu" first, then the others as created. */
    async wordLists(learnerId: string): Promise<WordListSummary[]> {
      await savedListId(db, learnerId, clock.now());
      const rows = await db
        .select({
          id: schema.wordList.id,
          name: schema.wordList.name,
          kind: schema.wordList.kind,
          wordCount: count(schema.wordListWord.wordId),
          learnedCount: sql<number>`count(*) filter (where ${knowsWord(learnerId, schema.wordListWord.wordId)})`.mapWith(Number),
        })
        .from(schema.wordList)
        .leftJoin(schema.wordListWord, eq(schema.wordListWord.listId, schema.wordList.id))
        .where(eq(schema.wordList.learnerId, learnerId))
        .groupBy(schema.wordList.id)
        .orderBy(asc(schema.wordList.seq));
      const lists = rows.map(({ kind, ...list }) => ({ ...list, saved: kind === "saved" }));
      return [...lists.filter((l) => l.saved), ...lists.filter((l) => !l.saved)];
    },

    /**
     * Makes a Word List named `name` for the Learner and returns its id.
     * Throws WordListLimitError when they already have MAX_WORD_LISTS.
     */
    async createWordList(learnerId: string, name: string): Promise<string> {
      const tidied = tidyName(name);
      return db.transaction(async (tx) => {
        // Holds the Learner's row so two lists made at once count each other.
        await tx
          .select({ id: schema.learner.id })
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        if ((await ownListCount(tx, learnerId)) >= MAX_WORD_LISTS) {
          throw new WordListLimitError();
        }
        const [list] = await tx
          .insert(schema.wordList)
          .values({ learnerId, kind: "custom", name: tidied, createdAt: clock.now() })
          .returning({ id: schema.wordList.id });
        return list.id;
      });
    },

    /** Renames the Learner's list `listId`. "Đã lưu" keeps its name. */
    async renameWordList(learnerId: string, listId: string, name: string): Promise<void> {
      const tidied = tidyName(name);
      const list = await customList(db, learnerId, listId);
      await db.update(schema.wordList).set({ name: tidied }).where(eq(schema.wordList.id, list.id));
    },

    /**
     * Deletes the Learner's list `listId`; the Cards of its Words stay.
     * "Đã lưu" cannot be deleted.
     */
    async deleteWordList(learnerId: string, listId: string): Promise<void> {
      const list = await customList(db, learnerId, listId);
      await db.delete(schema.wordList).where(eq(schema.wordList.id, list.id));
    },

    /**
     * The Learner's Word List `listId` with its Words, newest saved first,
     * or null when the Learner has no such list.
     */
    async wordList(learnerId: string, listId: string): Promise<WordListDetails | null> {
      const list = await ownList(db, learnerId, listId);
      if (!list) return null;
      const rows = await db
        .select({
          ...libraryWordFields,
          owner: schema.word.learnerId,
          learned: knowsWord(learnerId, schema.word.id),
        })
        .from(schema.wordListWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.wordListWord.wordId))
        .where(eq(schema.wordListWord.listId, list.id))
        .orderBy(desc(schema.wordListWord.seq));
      return {
        id: list.id,
        name: list.name,
        saved: list.kind === "saved",
        words: rows.map(({ owner, ...word }) => ({ ...word, personal: owner !== null })),
      };
    },

    /**
     * Saves the Word to the Learner's list `listId`, or to "Đã lưu" without
     * one. Saving a Word the list holds already changes nothing. Throws
     * WordListNotFoundError when the Learner has no such list.
     */
    async saveWord(learnerId: string, wordId: string, listId?: string): Promise<void> {
      await checkWord(db, learnerId, wordId);
      const now = clock.now();
      const target = listId ?? (await savedListId(db, learnerId, now));
      if (!(await ownList(db, learnerId, target))) throw new WordListNotFoundError();
      await db
        .insert(schema.wordListWord)
        .values({ listId: target, wordId, savedAt: now })
        .onConflictDoNothing();
    },

    /**
     * Makes a Word List named `name` and saves the Word to it. When the
     * Learner already has MAX_WORD_LISTS lists, saves it to "Đã lưu"
     * instead, so saving never fails for want of room.
     */
    async saveWordToNewList(
      learnerId: string,
      wordId: string,
      name: string,
    ): Promise<{ listId: string; fellBack: boolean }> {
      // Checked first, so a Word that cannot be saved leaves no empty list.
      await checkWord(db, learnerId, wordId);
      const full = (await ownListCount(db, learnerId)) >= MAX_WORD_LISTS;
      let listId: string;
      let fellBack = false;
      try {
        // With every list taken the name is not needed, so it is not checked.
        if (full) throw new WordListLimitError();
        listId = await this.createWordList(learnerId, name);
      } catch (error) {
        if (!(error instanceof WordListLimitError)) throw error;
        listId = await savedListId(db, learnerId, clock.now());
        fellBack = true;
      }
      await this.saveWord(learnerId, wordId, listId);
      return { listId, fellBack };
    },

    /**
     * Adds every Word of the Learner's list `fromListId` to their list
     * `toListId`, keeping their order, and returns how many were not there
     * yet. Words already in `toListId` stay as they were. Throws
     * WordListNotFoundError when the Learner lacks either list.
     */
    async copyWordsToList(learnerId: string, fromListId: string, toListId: string): Promise<number> {
      const [from, to] = await Promise.all([
        ownList(db, learnerId, fromListId),
        ownList(db, learnerId, toListId),
      ]);
      if (!from || !to) throw new WordListNotFoundError();
      if (from.id === to.id) return 0;
      const words = await db
        .select({ wordId: schema.wordListWord.wordId })
        .from(schema.wordListWord)
        .where(eq(schema.wordListWord.listId, from.id))
        .orderBy(asc(schema.wordListWord.seq));
      if (words.length === 0) return 0;
      const now = clock.now();
      const added = await db
        .insert(schema.wordListWord)
        .values(words.map(({ wordId }) => ({ listId: to.id, wordId, savedAt: now })))
        .onConflictDoNothing()
        .returning({ wordId: schema.wordListWord.wordId });
      return added.length;
    },

    /** Takes the Word out of the Learner's list `listId`; its Card stays. */
    async removeWordFromList(learnerId: string, listId: string, wordId: string): Promise<void> {
      const list = await ownList(db, learnerId, listId);
      if (!list) throw new WordListNotFoundError();
      await db
        .delete(schema.wordListWord)
        .where(
          and(eq(schema.wordListWord.listId, list.id), eq(schema.wordListWord.wordId, wordId)),
        );
    },

    /**
     * For each of `wordIds` the Learner saved, the ids of their lists that
     * hold it, in the order wordLists gives them.
     */
    async listsHoldingWords(
      learnerId: string,
      wordIds: string[],
    ): Promise<Record<string, string[]>> {
      if (wordIds.length === 0) return {};
      const rows = await db
        .select({ wordId: schema.wordListWord.wordId, listId: schema.wordList.id })
        .from(schema.wordListWord)
        .innerJoin(schema.wordList, eq(schema.wordList.id, schema.wordListWord.listId))
        .where(
          and(
            eq(schema.wordList.learnerId, learnerId),
            inArray(schema.wordListWord.wordId, wordIds),
          ),
        )
        // "Đã lưu" sorts before "custom".
        .orderBy(desc(schema.wordList.kind), asc(schema.wordList.seq));
      const holding: Record<string, string[]> = {};
      for (const { wordId, listId } of rows) (holding[wordId] ??= []).push(listId);
      return holding;
    },
  };
}
