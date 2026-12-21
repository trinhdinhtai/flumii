import { and, asc, count, desc, eq, gte, inArray, max, not, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db, Learner } from ".";
import { listDecks, type CuratedDeckSummary, type LibraryWord } from "./curated-deck";
import { dueCountToday, getLearner, learnWord } from "./daily-review";
import { knowsWord } from "./known-word";
import { checkLearnableWord, libraryWordFields } from "./library-word";
import { markStudiedDay } from "./studied-day";
import { startOfDay } from "./time";
import { ownList } from "./word-list";
import { XP_PER_LESSON_WORD } from "./xp-rules";

/** The New Word Limit: Words a Learner may learn through Học each day. */
export const NEW_WORD_LIMIT = 200;

/** Over this many Cards due, the Learner is reminded to review before learning more. */
export const OVERLOAD_DUE_COUNT = 100;

/**
 * A Learn Session on a Curated Deck or a Word List: the Words the Learner
 * can still sort.
 */
export type LearnSession = {
  /**
   * Words with no Card of the Learner's: unsorted ones in Deck or list
   * order, then those they put off (Để sau), earliest first.
   */
  words: LibraryWord[];
  /** How many more Words the Learner may learn through Học today. */
  newWordsLeftToday: number;
  /** The Learner's Cards due today, as Daily Review counts them. */
  dueCount: number;
};

/**
 * Where a Word of a Deck stands for a Learner: Chưa học (`new`), Để sau
 * (`later`), or Đã học (`learned`), once it is their Card.
 */
export type DeckWordStatus = "new" | "later" | "learned";

/** A Word of a Curated Deck, with where it stands for a Learner. */
export type DeckWord = LibraryWord & { status: DeckWordStatus };

/**
 * How one Word went in a lesson: whether the Learner missed it in any
 * round, or marked it Chưa nhớ.
 */
export type LessonResult = { wordId: string; missed: boolean };

/** Thrown when a lesson would take the Learner past today's New Word Limit. */
export class NewWordLimitError extends Error {
  constructor() {
    super(`The Learner may learn at most ${NEW_WORD_LIMIT} new Words a day`);
    this.name = "NewWordLimitError";
  }
}

/** How many more Words the Learner may learn through Học today. */
async function newWordsLeftToday(q: Db, learner: Learner, now: Date) {
  const learned = await q.$count(
    schema.card,
    and(
      eq(schema.card.learnerId, learner.id),
      eq(schema.card.origin, "lesson"),
      gte(schema.card.createdAt, startOfDay(now, learner.timezone)),
    ),
  );
  return Math.max(NEW_WORD_LIMIT - learned, 0);
}

/** The id of the published Curated Deck `slug`, if there is one. */
async function publishedCuratedDeck(q: Db, slug: string) {
  const [deck] = await q
    .select({ id: schema.deck.id })
    .from(schema.deck)
    .where(
      and(
        eq(schema.deck.kind, "curated"),
        eq(schema.deck.slug, slug),
        eq(schema.deck.state, "published"),
      ),
    );
  return deck;
}

/**
 * A published Curated Deck the Learner has started sorting in a Learn
 * Session and has Words left to sort in.
 */
export type DeckInProgress = CuratedDeckSummary & {
  /** Words of the Deck that are the Learner's Cards, learned in any Deck. */
  learnedCount: number;
  /** Words of the Deck still to learn: no Card, put off (Để sau) or not. */
  leftCount: number;
};

/** Joins the Learner's Để sau of each Word, if they put it off. */
function putOffBy(learnerId: string) {
  return and(
    eq(schema.skippedWord.learnerId, learnerId),
    eq(schema.skippedWord.wordId, schema.word.id),
  );
}

/** Unsorted Words first, then those put off, earliest first. */
const putOffLast = [sql`${schema.skippedWord.createdAt} is not null`, asc(schema.skippedWord.createdAt)];

/** A Learn Session on `words`, with the Learner's room for new Words today. */
async function sessionOn(q: Db, learnerId: string, now: Date, words: LibraryWord[]): Promise<LearnSession> {
  const learner = await getLearner(q, learnerId);
  const [left, dueCount] = await Promise.all([
    newWordsLeftToday(q, learner, now),
    dueCountToday(q, learner, now),
  ]);
  return { words, newWordsLeftToday: left, dueCount };
}

export function learnSessions(deps: CoreDeps) {
  const { db, clock } = deps;
  return {
    /**
     * The Learn Session of the Learner on the published Curated Deck
     * `slug`, or null when there is no such Deck.
     */
    async learnSession(learnerId: string, slug: string): Promise<LearnSession | null> {
      const deck = await publishedCuratedDeck(db, slug);
      if (!deck) return null;
      const words = await db
        .select(libraryWordFields)
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .leftJoin(schema.skippedWord, putOffBy(learnerId))
        .where(
          and(
            eq(schema.deckWord.deckId, deck.id),
            not(knowsWord(learnerId, schema.word.id)),
          ),
        )
        .orderBy(...putOffLast, asc(schema.deckWord.position));
      return sessionOn(db, learnerId, clock.now(), words);
    },

    /**
     * The Learn Session of the Learner on their Word List `listId`, as on a
     * Curated Deck but newest saved first, or null when they have no such
     * list.
     */
    async wordListLearnSession(learnerId: string, listId: string): Promise<LearnSession | null> {
      const list = await ownList(db, learnerId, listId);
      if (!list) return null;
      const words = await db
        .select(libraryWordFields)
        .from(schema.wordListWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.wordListWord.wordId))
        .leftJoin(schema.skippedWord, putOffBy(learnerId))
        .where(
          and(
            eq(schema.wordListWord.listId, list.id),
            not(knowsWord(learnerId, schema.word.id)),
          ),
        )
        .orderBy(...putOffLast, desc(schema.wordListWord.seq));
      return sessionOn(db, learnerId, clock.now(), words);
    },

    /**
     * Luyện lại (Practice) on the published Curated Deck `slug`: the Words
     * of it that are the Learner's Cards, in Deck order, or null when there
     * is no such Deck. Practice changes no Card, so nothing records it.
     */
    async practiceWords(learnerId: string, slug: string): Promise<LibraryWord[] | null> {
      const deck = await publishedCuratedDeck(db, slug);
      if (!deck) return null;
      return db
        .select(libraryWordFields)
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .innerJoin(
          schema.card,
          and(eq(schema.card.wordId, schema.word.id), eq(schema.card.learnerId, learnerId)),
        )
        .where(eq(schema.deckWord.deckId, deck.id))
        .orderBy(asc(schema.deckWord.position));
    },

    /**
     * Luyện lại (Practice) on the Learner's Word List `listId`: the Words of
     * it the list shows as learned, newest saved first, or null when they
     * have no such list. Like practiceWords, it records nothing.
     */
    async wordListPracticeWords(learnerId: string, listId: string): Promise<LibraryWord[] | null> {
      const list = await ownList(db, learnerId, listId);
      if (!list) return null;
      return db
        .select(libraryWordFields)
        .from(schema.wordListWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.wordListWord.wordId))
        .where(
          and(eq(schema.wordListWord.listId, list.id), knowsWord(learnerId, schema.word.id)),
        )
        .orderBy(desc(schema.wordListWord.seq));
    },

    /**
     * Every Word of the published Curated Deck `slug`, in Deck order, with
     * where it stands for the Learner, or null when there is no such Deck.
     */
    async deckWordsFor(learnerId: string, slug: string): Promise<DeckWord[] | null> {
      const deck = await publishedCuratedDeck(db, slug);
      if (!deck) return null;
      const rows = await db
        .select({
          ...libraryWordFields,
          known: knowsWord(learnerId, schema.word.id),
          putOff: schema.skippedWord.createdAt,
        })
        .from(schema.deckWord)
        .innerJoin(schema.word, eq(schema.word.id, schema.deckWord.wordId))
        .leftJoin(
          schema.skippedWord,
          and(
            eq(schema.skippedWord.wordId, schema.word.id),
            eq(schema.skippedWord.learnerId, learnerId),
          ),
        )
        .where(eq(schema.deckWord.deckId, deck.id))
        .orderBy(asc(schema.deckWord.position));
      return rows.map(({ known, putOff, ...word }) => ({
        ...word,
        // Having the Word outranks having put it off before.
        status: known ? "learned" : putOff ? "later" : "new",
      }));
    },

    /**
     * Để sau: the Learner's Learn Sessions offer the Word after every
     * unsorted one, and after Words put off before it. Putting it off again
     * moves it to the end.
     */
    async skipWord(learnerId: string, wordId: string): Promise<void> {
      const now = clock.now();
      await checkLearnableWord(db, learnerId, wordId);
      await db
        .insert(schema.skippedWord)
        .values({ learnerId, wordId, createdAt: now })
        .onConflictDoUpdate({
          target: [schema.skippedWord.learnerId, schema.skippedWord.wordId],
          set: { createdAt: now },
        });
    },

    /**
     * Biết rồi: makes the Word the Learner's Card at once, its first review
     * rated Quá dễ. A Word that is their Card already stays as it is.
     */
    async markWordKnown(learnerId: string, wordId: string): Promise<void> {
      const now = clock.now();
      await getLearner(db, learnerId);
      await db.transaction((tx) =>
        learnWord(tx, { learnerId, wordId, rating: "easy", origin: "known", now }),
      );
    },

    /**
     * Takes Biết rồi back, so the Learner can sort the Word again: the Card
     * it made goes. A Card from a lesson, or one reviewed since, stays.
     * Returns whether the Word is unsorted now.
     */
    async unmarkWordKnown(learnerId: string, wordId: string): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [card] = await tx
          .select({ id: schema.card.id, origin: schema.card.origin })
          .from(schema.card)
          .where(and(eq(schema.card.learnerId, learnerId), eq(schema.card.wordId, wordId)))
          .for("update");
        if (!card) return true;
        if (card.origin !== "known") return false;
        const reviews = await tx.$count(schema.reviewLog, eq(schema.reviewLog.cardId, card.id));
        if (reviews > 1) return false;
        await tx.delete(schema.card).where(eq(schema.card.id, card.id));
        return true;
      });
    },

    /**
     * Ends a lesson: each Word becomes the Learner's Card, its first review
     * rated Đã nhớ, or Quên rồi when it was missed, and
     * today becomes a Studied Day. Returns the XP (lá) the lesson earned: the
     * same for each new Card, missed or not. A Word that is their Card
     * already, as when the same lesson is sent again, stays as it is and
     * earns nothing. Throws NewWordLimitError when the new Cards would pass
     * today's New Word Limit; then no Word becomes a Card.
     */
    async finishLesson(learnerId: string, results: LessonResult[]): Promise<number> {
      if (results.length === 0) throw new Error("A lesson has at least one Word");
      const now = clock.now();
      return db.transaction(async (tx) => {
        // Locking the Learner serializes their lessons against the limit.
        const [learner] = await tx
          .select()
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        if (!learner) throw new Error(`No Learner "${learnerId}"`);
        const cards = await tx
          .select({ wordId: schema.card.wordId })
          .from(schema.card)
          .where(
            and(
              eq(schema.card.learnerId, learnerId),
              inArray(schema.card.wordId, results.map((r) => r.wordId)),
            ),
          );
        const learned = new Set(cards.map((c) => c.wordId));
        const fresh = results.filter((r) => !learned.has(r.wordId));
        if (fresh.length === 0) return 0;
        if (fresh.length > (await newWordsLeftToday(tx, learner, now))) {
          throw new NewWordLimitError();
        }

        let lastLog: string | null = null;
        let learnedCount = 0;
        for (const { wordId, missed } of fresh) {
          const log = await learnWord(tx, {
            learnerId,
            wordId,
            rating: missed ? "again" : "good",
            origin: "lesson",
            now,
          });
          if (!log) continue;
          lastLog = log;
          learnedCount++;
        }
        if (!lastLog) return 0;
        await markStudiedDay(tx, learner, now, lastLog);
        const xp = learnedCount * XP_PER_LESSON_WORD;
        await tx.insert(schema.xpEntry).values({
          learnerId,
          amount: xp,
          kind: "lesson",
          earnedAt: now,
        });
        return xp;
      });
    },

    /**
     * The published Curated Decks the Learner has learned or put off some
     * Words of, but not learned all: the Decks they are part way through,
     * the one they last sorted a Word of first.
     */
    async decksInProgress(learnerId: string): Promise<DeckInProgress[]> {
      const rows = await db
        .select({
          slug: schema.deck.slug,
          wordCount: count(schema.deckWord.wordId),
          learnedCount: sql<number>`count(*) filter (where ${knowsWord(learnerId, schema.deckWord.wordId)})`.mapWith(Number),
          skippedCount: count(schema.skippedWord.wordId),
          lastLearned: max(schema.card.createdAt),
          lastSkipped: max(schema.skippedWord.createdAt),
        })
        .from(schema.deck)
        .innerJoin(schema.deckWord, eq(schema.deckWord.deckId, schema.deck.id))
        .leftJoin(
          schema.card,
          and(eq(schema.card.wordId, schema.deckWord.wordId), eq(schema.card.learnerId, learnerId)),
        )
        .leftJoin(
          schema.skippedWord,
          and(
            eq(schema.skippedWord.wordId, schema.deckWord.wordId),
            eq(schema.skippedWord.learnerId, learnerId),
          ),
        )
        .where(and(eq(schema.deck.kind, "curated"), eq(schema.deck.state, "published")))
        .groupBy(schema.deck.id);

      const started = rows
        .map((row) => ({
          slug: row.slug!,
          learnedCount: row.learnedCount,
          // Words put off are still to learn.
          leftCount: row.wordCount - row.learnedCount,
          sorted: row.learnedCount + row.skippedCount,
          lastSorted: Math.max(row.lastLearned?.getTime() ?? 0, row.lastSkipped?.getTime() ?? 0),
        }))
        .filter((d) => d.sorted > 0 && d.leftCount > 0)
        .sort((a, b) => b.lastSorted - a.lastSorted);
      if (started.length === 0) return [];

      const summaries = new Map(
        (await listDecks(deps, inArray(schema.deck.slug, started.map((d) => d.slug)))).map(
          (d) => [d.slug, d],
        ),
      );
      return started.map(({ slug, learnedCount, leftCount }) => ({
        ...summaries.get(slug)!,
        learnedCount,
        leftCount,
      }));
    },
  };
}
