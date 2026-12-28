import { and, asc, eq, gte, lt } from "drizzle-orm";
import { DefaultScheduler, Rating as FsrsRating } from "ts-fsrs";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db, Learner } from ".";
import { checkLearnableWord } from "./library-word";
import { recordStudiedDay } from "./studied-day";
import { startOfDay, startOfNextDay } from "./time";
import { XP_PER_REVIEWED_CARD } from "./xp-rules";

/** A Learner's self-assessments after flipping a Card: Quên rồi / Mơ hồ / Đã nhớ / Quá dễ. */
export const RATINGS = ["again", "hard", "good", "easy"] as const;
export type Rating = (typeof RATINGS)[number];

const fsrsGrades = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
} as const;

export type ReviewWord = {
  term: string;
  partOfSpeech: string;
  meaning: string;
  ipaUk: string;
  ipaUs: string;
  /** Public URL of the term spoken in a British accent, or null. */
  audioUk: string | null;
  /** Public URL of the term spoken in an American accent, or null. */
  audioUs: string | null;
  example: string;
  exampleTranslation: string;
  /** The Definition in English; empty when the Word has none. */
  definition: string;
  /** The Definition in Vietnamese; empty when the Word has none. */
  definitionTranslation: string;
};

/**
 * What Daily Review shows next: a Card, with how long each Rating would put
 * off its next review, in milliseconds.
 */
export type ReviewItem = {
  wordId: string;
  word: ReviewWord;
  intervals: Record<Rating, number>;
};

export type WaitingCards = {
  count: number;
  /** How long until the first of them is due, in milliseconds. */
  nextIn: number;
  /** When the last of them is due. */
  lastDueAt: Date;
};

export type DailyReview = {
  /** Cards to review now. */
  dueCount: number;
  /** The Card to review now, or null when none is due yet. */
  next: ReviewItem | null;
  /** Cards that come back later today, once their learning step is up; null when none do. */
  waiting: WaitingCards | null;
  /** Whether the Learner's latest Rating can still be undone. */
  canUndo: boolean;
};

/** The FSRS state of a Card, as recorded in its review log. */
export type FsrsState = {
  scheduleStatus: "new" | "learning" | "review";
  /** 0 New, 1 Learning, 2 Review, 3 Relearning. */
  state: 0 | 1 | 2 | 3;
  dueAt: Date;
  lastReviewAt: Date | null;
  stability: number;
  stabilityFast: number;
  difficulty: number;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
};

export type ReviewLogEntry = {
  rating: Rating;
  reviewedAt: Date;
  before: FsrsState;
  after: FsrsState;
};

const wordFields = {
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

let scheduler: Promise<DefaultScheduler<"FSRS-7">> | undefined;
function getScheduler() {
  scheduler ??= DefaultScheduler({ version: "FSRS-7", enableFuzz: false });
  return scheduler;
}

function fsrsState(card: FsrsState): FsrsState {
  return {
    scheduleStatus: card.scheduleStatus,
    state: card.state,
    dueAt: card.dueAt,
    lastReviewAt: card.lastReviewAt,
    stability: card.stability,
    stabilityFast: card.stabilityFast,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    scheduledDays: card.scheduledDays,
    learningStep: card.learningStep,
  };
}

/** Review logs keep FSRS state as JSON, where dates become strings. */
function reviveState(json: unknown): FsrsState {
  const state = json as FsrsState & { dueAt: string; lastReviewAt: string | null };
  return {
    ...state,
    dueAt: new Date(state.dueAt),
    lastReviewAt: state.lastReviewAt ? new Date(state.lastReviewAt) : null,
  };
}

/**
 * Makes the Word `wordId` the Learner's Card through a Learn Session, with
 * `rating` as its first review, and returns that review's log id; or null,
 * changing nothing, when the Learner has a Card for the Word already.
 */
export async function learnWord(
  q: Db,
  { learnerId, wordId, rating, origin, now }: {
    learnerId: string;
    wordId: string;
    rating: Rating;
    origin: CardOrigin;
    now: Date;
  },
): Promise<string | null> {
  await checkLearnableWord(q, learnerId, wordId);
  const fsrs = await getScheduler();
  const before = fsrsState(fsrs.newCard({ now }));
  const [card] = await q
    .insert(schema.card)
    .values({ learnerId, wordId, ...before, origin, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: schema.card.id });
  if (!card) return null;
  const after = fsrsState(
    fsrs.review({ card: { ...before, cardId: card.id }, grade: fsrsGrades[rating], now }).card,
  );
  await q.update(schema.card).set(after).where(eq(schema.card.id, card.id));
  const [log] = await q
    .insert(schema.reviewLog)
    .values({ cardId: card.id, rating, reviewedAt: now, before, after })
    .returning({ id: schema.reviewLog.id });
  return log.id;
}

export async function getLearner(db: Db, learnerId: string) {
  const [learner] = await db
    .select()
    .from(schema.learner)
    .where(eq(schema.learner.id, learnerId));
  if (!learner) throw new Error(`No Learner "${learnerId}"`);
  return learner;
}

/** How a Word became the Learner's Card: in a lesson, or marked Biết rồi. */
type CardOrigin = (typeof schema.card.origin.enumValues)[number];

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * When a Card comes back by Rating on its first Daily Review and while it
 * is (re)learning: 10 phút, 1 ngày, 2 ngày, 1 tuần.
 */
const FIRST_REVIEW_INTERVALS: Record<Rating, number> = {
  again: 10 * MINUTE,
  hard: DAY,
  good: 2 * DAY,
  easy: 7 * DAY,
};

/**
 * The FSRS state of `card` after the Learner rates it `rating` at `now`.
 * On the first Daily Review of a Card from a lesson, and on every review
 * while a Card is learning or relearning, it waits a fixed
 * FIRST_REVIEW_INTERVALS: rated Quên rồi it stays learning, otherwise it
 * goes to review. FSRS still updates its memory model (stability,
 * difficulty) as usual, and alone schedules every other review: also the
 * first of a Card marked Biết rồi, which has waited weeks already and would
 * otherwise come back sooner for being remembered.
 */
async function reviewed(
  card: FsrsState & { cardId: string; origin: CardOrigin },
  rating: Rating,
  now: Date,
): Promise<FsrsState> {
  const fsrs = await getScheduler();
  const after = fsrsState(fsrs.review({ card, grade: fsrsGrades[rating], now }).card);
  // Its first Daily Review after a lesson, or any review while it is
  // (re)learning: a Card rated Quên rồi keeps these waits until it is rated
  // otherwise.
  const firstAfterLesson = card.reps === 1 && card.origin === "lesson";
  if (!firstAfterLesson && card.scheduleStatus !== "learning") return after;

  const interval = FIRST_REVIEW_INTERVALS[rating];
  const dueAt = new Date(now.getTime() + interval);
  if (rating === "again") return { ...after, dueAt };
  return {
    ...after,
    dueAt,
    scheduleStatus: "review",
    state: 2,
    learningStep: 0,
    scheduledDays: interval / DAY,
  };
}

/** How long each Rating of `card` at `now` would put off its next review. */
async function previewIntervals(
  card: FsrsState & { cardId: string; origin: CardOrigin },
  now: Date,
): Promise<Record<Rating, number>> {
  const entries = await Promise.all(
    RATINGS.map(async (rating) => {
      const { dueAt } = await reviewed(card, rating, now);
      return [rating, dueAt.getTime() - now.getTime()] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<Rating, number>;
}

/** A row with a Word's fields as the item Daily Review shows. */
function reviewItem(
  row: { wordId: string } & ReviewWord,
  intervals: Record<Rating, number>,
): ReviewItem {
  return {
    wordId: row.wordId,
    intervals,
    word: {
      term: row.term,
      partOfSpeech: row.partOfSpeech,
      meaning: row.meaning,
      ipaUk: row.ipaUk,
      ipaUs: row.ipaUs,
      audioUk: row.audioUk,
      audioUs: row.audioUs,
      example: row.example,
      exampleTranslation: row.exampleTranslation,
      definition: row.definition,
      definitionTranslation: row.definitionTranslation,
    },
  };
}

/**
 * The Learner's Cards due today, soonest first: Cards in review are due
 * for the whole day, Cards in learning or relearning steps once their step
 * is up (`dueNow`), and wait for it otherwise (`later`). Steps that are up by
 * `upTo` count as up already.
 */
async function dueCardsToday(q: Db, learner: Learner, now: Date, upTo = now) {
  const cards = await q
    .select({
      wordId: schema.word.id,
      ...wordFields,
      scheduleStatus: schema.card.scheduleStatus,
      dueAt: schema.card.dueAt,
    })
    .from(schema.card)
    .innerJoin(schema.word, eq(schema.word.id, schema.card.wordId))
    .where(
      and(
        eq(schema.card.learnerId, learner.id),
        lt(schema.card.dueAt, startOfNextDay(now, learner.timezone)),
      ),
    )
    .orderBy(asc(schema.card.dueAt), asc(schema.card.seq));

  const isDueNow = (c: (typeof cards)[number]) =>
    c.scheduleStatus === "review" || c.dueAt <= now || c.dueAt <= upTo;
  return {
    dueNow: cards.filter(isDueNow),
    later: cards.filter((c) => !isDueNow(c)),
  };
}

/** How many of the Learner's Cards are due now, and how many wait to come back today. */
export async function dueCountsToday(q: Db, learner: Learner, now: Date) {
  const { dueNow, later } = await dueCardsToday(q, learner, now);
  return { dueNow: dueNow.length, waiting: later.length };
}

/** How many of the Learner's Cards are still to review today, waiting ones too. */
export async function dueCountToday(q: Db, learner: Learner, now: Date) {
  const { dueNow, waiting } = await dueCountsToday(q, learner, now);
  return dueNow + waiting;
}

export function dailyReviews({ db, clock }: CoreDeps) {
  /** The Learner's undoable Rating, if they made it today. */
  async function undoableRating(q: Db, learner: Learner, now: Date) {
    if (!learner.undoableReviewLogId) return undefined;
    const [log] = await q
      .select({
        id: schema.reviewLog.id,
        cardId: schema.reviewLog.cardId,
        before: schema.reviewLog.before,
      })
      .from(schema.reviewLog)
      .where(
        and(
          eq(schema.reviewLog.id, learner.undoableReviewLogId),
          gte(schema.reviewLog.reviewedAt, startOfDay(now, learner.timezone)),
        ),
      );
    return log;
  }

  return {
    /**
     * Today's Daily Review for the Learner and what to show next. Cards whose
     * learning step is not up yet wait, unless the Learner chose to review
     * ahead: then those due by `aheadTo` count as due now. A Card rated Quên
     * rồi meanwhile is due after it, so it waits again. New Words come in
     * through Learn Sessions only.
     */
    async dailyReview(
      learnerId: string,
      { aheadTo }: { aheadTo?: Date } = {},
    ): Promise<DailyReview> {
      const now = clock.now();
      const learner = await getLearner(db, learnerId);
      const [{ dueNow, later }, undoable] = await Promise.all([
        dueCardsToday(db, learner, now, aheadTo),
        undoableRating(db, learner, now),
      ]);

      const nextCard = dueNow.at(0);
      let next: ReviewItem | null = null;
      if (nextCard) {
        const [card] = await db
          .select()
          .from(schema.card)
          .where(
            and(
              eq(schema.card.learnerId, learnerId),
              eq(schema.card.wordId, nextCard.wordId),
            ),
          );
        next = reviewItem(
          nextCard,
          await previewIntervals({ ...fsrsState(card), cardId: card.id, origin: card.origin }, now),
        );
      }

      return {
        dueCount: dueNow.length,
        next,
        waiting:
          later.length > 0
            ? {
                count: later.length,
                nextIn: later[0].dueAt.getTime() - now.getTime(),
                lastDueAt: later[later.length - 1].dueAt,
              }
            : null,
        canUndo: undoable !== undefined,
      };
    },

    /**
     * Records the Learner's Rating of a Word's Card due today, schedules its
     * next review and returns the XP (lá) it earned, the same for any Rating.
     */
    async rate(learnerId: string, wordId: string, rating: Rating): Promise<number> {
      const now = clock.now();

      return db.transaction(async (tx) => {
        // Locking the Learner serializes their Ratings, so racing requests
        // cannot rate a Card twice.
        const [learner] = await tx
          .select()
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        if (!learner) throw new Error(`No Learner "${learnerId}"`);

        const { dueNow, later } = await dueCardsToday(tx, learner, now);
        if (![...dueNow, ...later].some((c) => c.wordId === wordId)) {
          throw new Error(`The Card for Word "${wordId}" is not due today`);
        }
        const [card] = await tx
          .select()
          .from(schema.card)
          .where(
            and(eq(schema.card.learnerId, learnerId), eq(schema.card.wordId, wordId)),
          );

        const before = fsrsState(card);
        const after = await reviewed(
          { ...before, cardId: card.id, origin: card.origin },
          rating,
          now,
        );
        await tx.update(schema.card).set(after).where(eq(schema.card.id, card.id));
        const [log] = await tx
          .insert(schema.reviewLog)
          .values({ cardId: card.id, rating, reviewedAt: now, before, after })
          .returning({ id: schema.reviewLog.id });
        await tx
          .update(schema.learner)
          .set({ undoableReviewLogId: log.id })
          .where(eq(schema.learner.id, learnerId));
        await recordStudiedDay(tx, learner, now, {
          reviewLogId: log.id,
          dueCount: await dueCountToday(tx, learner, now),
        });
        await tx.insert(schema.xpEntry).values({
          learnerId,
          amount: XP_PER_REVIEWED_CARD,
          kind: "review",
          reviewLogId: log.id,
          earnedAt: now,
        });
        return XP_PER_REVIEWED_CARD;
      });
    },

    /**
     * Takes back the Learner's latest Rating, if they made it today: its
     * Card gets the FSRS state it had before and the Rating leaves the review
     * log. Only one Rating can be taken back; the next one becomes undoable once the
     * Learner rates again.
     * Returns whether there was a Rating to take back.
     */
    async undoLastRating(learnerId: string): Promise<boolean> {
      const now = clock.now();
      return db.transaction(async (tx) => {
        // Locked like in `rate`, so an undo cannot race a Rating.
        const [learner] = await tx
          .select()
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        if (!learner) throw new Error(`No Learner "${learnerId}"`);
        const last = await undoableRating(tx, learner, now);
        if (!last) return false;

        await tx
          .update(schema.learner)
          .set({ undoableReviewLogId: null })
          .where(eq(schema.learner.id, learnerId));

        await tx
          .update(schema.card)
          .set(reviveState(last.before))
          .where(eq(schema.card.id, last.cardId));
        // The Rating never counted, so its XP goes; this is no XP taken back
        // (ADR 0010). The ledger keeps XP when a review log goes otherwise.
        await tx.delete(schema.xpEntry).where(eq(schema.xpEntry.reviewLogId, last.id));
        await tx.delete(schema.reviewLog).where(eq(schema.reviewLog.id, last.id));
        // A Studied Day made by this Rating goes with it.
        return true;
      });
    },

    /** Every Rating of the Learner's Card for a Word, oldest first. */
    async reviewHistory(learnerId: string, wordId: string): Promise<ReviewLogEntry[]> {
      const rows = await db
        .select({
          rating: schema.reviewLog.rating,
          reviewedAt: schema.reviewLog.reviewedAt,
          before: schema.reviewLog.before,
          after: schema.reviewLog.after,
        })
        .from(schema.reviewLog)
        .innerJoin(schema.card, eq(schema.card.id, schema.reviewLog.cardId))
        .where(
          and(eq(schema.card.learnerId, learnerId), eq(schema.card.wordId, wordId)),
        )
        .orderBy(asc(schema.reviewLog.seq));
      return rows.map((row) => ({
        ...row,
        before: reviveState(row.before),
        after: reviveState(row.after),
      }));
    },
  };
}
