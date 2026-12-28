import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db, Learner } from ".";
import { dueCountsToday, getLearner } from "./daily-review";
import { streakOf } from "./studied-day";
import { addDays, localDate, startOfLocalDate } from "./time";

/** How many days ahead the forecast of due Cards looks. */
const FORECAST_DAYS = 7;

/** How many days back accuracy looks, so it follows the Learner's memory now. */
const ACCURACY_DAYS = 30;

/** A Card waiting this many days or more is đã thành thạo (Mastery Tier 5). */
const MASTERED_DAYS = 60;

/** How the Learner is getting on overall. */
export type Progress = {
  streak: number;
  /** Whether today is a Studied Day yet. */
  studiedToday: boolean;
  /** Cards to review now, as Daily Review counts them. */
  dueToday: number;
  /** Cards that come back later today, once their learning step is up. */
  waitingToday: number;
  /** Words that became the Learner's Cards, in any Deck. */
  learnedWordCount: number;
  /** Cards that fall due on each of the next days, from tomorrow. */
  forecast: { day: string; dueCount: number }[];
  /**
   * The Learner's Cards by how far along they are: đang học, still in
   * FSRS's short learning or relearning steps; đang ôn tập, on the review
   * schedule; đã thành thạo, waiting `MASTERED_DAYS` days or more.
   */
  cardStates: { learning: number; reviewing: number; mastered: number };
  /** Ratings made in Ôn tập, ever: not those of lessons or Biết rồi. */
  reviewCount: number;
  /**
   * The share of the last `ACCURACY_DAYS` days' Ôn tập Ratings that were
   * not Quên rồi, from 0 to 1; null while there are none.
   */
  accuracy: number | null;
};

/**
 * How many of the Learner's Cards fall due on each of the next
 * `FORECAST_DAYS` days.
 */
async function forecastOf(q: Db, learner: Learner, now: Date) {
  const today = localDate(now, learner.timezone);
  const days = Array.from({ length: FORECAST_DAYS }, (_, i) => addDays(today, i + 1));
  const from = startOfLocalDate(days[0], learner.timezone);
  const until = startOfLocalDate(addDays(today, FORECAST_DAYS + 1), learner.timezone);
  const cards = await q
    .select({ dueAt: schema.card.dueAt })
    .from(schema.card)
    .where(
      and(
        eq(schema.card.learnerId, learner.id),
        gte(schema.card.dueAt, from),
        lt(schema.card.dueAt, until),
      ),
    );

  const dueCounts = new Map(days.map((day) => [day, 0]));
  for (const { dueAt } of cards) {
    const day = localDate(dueAt, learner.timezone);
    dueCounts.set(day, dueCounts.get(day)! + 1);
  }
  return days.map((day) => ({ day, dueCount: dueCounts.get(day)! }));
}

/** How many of the Learner's Cards are in each of `Progress["cardStates"]`. */
async function cardStatesOf(q: Db, learner: Learner) {
  const review = sql`${schema.card.state} = 2`;
  const [row] = await q
    .select({
      learning: sql<number>`count(*) filter (where not ${review})`.mapWith(Number),
      reviewing: sql<number>`count(*) filter (where ${review} and ${schema.card.scheduledDays} < ${MASTERED_DAYS})`.mapWith(Number),
      mastered: sql<number>`count(*) filter (where ${review} and ${schema.card.scheduledDays} >= ${MASTERED_DAYS})`.mapWith(Number),
    })
    .from(schema.card)
    .where(eq(schema.card.learnerId, learner.id));
  return row;
}

/** The Learner's Ôn tập Ratings, ever and lately, and their accuracy. */
async function reviewStatsOf(q: Db, learner: Learner, now: Date) {
  const since = new Date(now.getTime() - ACCURACY_DAYS * 24 * 60 * 60 * 1000);
  // Through gte, so the column maps the Date for the driver; raw sql would not.
  const recent = gte(schema.reviewLog.reviewedAt, since);
  const [row] = await q
    .select({
      reviewCount: count(),
      recentCount: sql<number>`count(*) filter (where ${recent})`.mapWith(Number),
      recentRemembered: sql<number>`count(*) filter (where ${recent} and ${schema.reviewLog.rating} <> 'again')`.mapWith(Number),
    })
    .from(schema.reviewLog)
    .innerJoin(schema.card, eq(schema.card.id, schema.reviewLog.cardId))
    .where(
      and(
        eq(schema.card.learnerId, learner.id),
        // A Card's first Rating, from a lesson or Biết rồi, is not Ôn tập.
        sql`${schema.reviewLog.before}->>'scheduleStatus' <> 'new'`,
      ),
    );
  const accuracy = row.recentCount === 0 ? null : row.recentRemembered / row.recentCount;
  return { reviewCount: row.reviewCount, accuracy };
}

/** How many Words have become the Learner's Cards: their Word đã học. */
export async function learnedWordCountOf(q: Db, learnerId: string) {
  const [{ learnedWordCount }] = await q
    .select({ learnedWordCount: count() })
    .from(schema.card)
    .where(eq(schema.card.learnerId, learnerId));
  return learnedWordCount;
}

export function progresses({ db, clock }: CoreDeps) {
  return {
    /**
     * The Learner's Streak, whether they have studied today, how many Cards
     * are due today and in the coming days, how many Words they have
     * learned, how far along their Cards are, and how often and how well
     * they review them.
     */
    async progress(learnerId: string): Promise<Progress> {
      const now = clock.now();
      const learner = await getLearner(db, learnerId);

      const [streak, due, forecast, reviewStats, cardStates, learnedWordCount] =
        await Promise.all([
          streakOf(db, learner, now),
          dueCountsToday(db, learner, now),
          forecastOf(db, learner, now),
          reviewStatsOf(db, learner, now),
          cardStatesOf(db, learner),
          learnedWordCountOf(db, learnerId),
        ]);
      return {
        ...streak,
        dueToday: due.dueNow,
        waitingToday: due.waiting,
        learnedWordCount,
        forecast,
        cardStates,
        ...reviewStats,
      };
    },
  };
}
