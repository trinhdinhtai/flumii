import { and, eq, gte, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { Db, Learner } from ".";
import { addDays, localDate, startOfDay } from "./time";

/**
 * Ratings in Daily Review in a day that make it a Studied Day whatever is
 * left due. The first review a Learn Session gives a new Card is no Rating.
 */
const STUDIED_DAY_RATINGS = 10;

/**
 * Makes today a Studied Day for the Learner if it is not one yet and they
 * have now rated enough Cards, or rated at least one and have none left due.
 * `reviewLogId` is the Rating just made, which then made the day.
 */
export async function recordStudiedDay(
  q: Db,
  learner: Learner,
  now: Date,
  { reviewLogId, dueCount }: { reviewLogId: string; dueCount: number },
) {
  const ratings = await q
    .select({ id: schema.reviewLog.id })
    .from(schema.reviewLog)
    .innerJoin(schema.card, eq(schema.card.id, schema.reviewLog.cardId))
    .where(
      and(
        eq(schema.card.learnerId, learner.id),
        gte(schema.reviewLog.reviewedAt, startOfDay(now, learner.timezone)),
        sql`${schema.reviewLog.before}->>'scheduleStatus' <> 'new'`,
      ),
    )
    .limit(STUDIED_DAY_RATINGS);
  if (ratings.length < STUDIED_DAY_RATINGS && dueCount > 0) return;
  await markStudiedDay(q, learner, now, reviewLogId);
}

/**
 * Makes today a Studied Day for the Learner, made by the review
 * `reviewLogId`, unless it is one already.
 */
export async function markStudiedDay(
  q: Db,
  learner: Learner,
  now: Date,
  reviewLogId: string,
) {
  await q
    .insert(schema.studiedDay)
    .values({ learnerId: learner.id, day: localDate(now, learner.timezone), reviewLogId })
    .onConflictDoNothing();
}

/**
 * The Learner's Streak: Studied Days in a row ending today, or yesterday
 * while today is not a Studied Day yet.
 */
export async function streakOf(q: Db, learner: Learner, now: Date) {
  const rows = await q
    .select({ day: schema.studiedDay.day })
    .from(schema.studiedDay)
    .where(eq(schema.studiedDay.learnerId, learner.id));
  return streakFrom(
    new Set(rows.map((r) => r.day)),
    localDate(now, learner.timezone),
  );
}

/** The Streak that Studied `days` make, `today` being the Learner's date. */
export function streakFrom(days: Set<string>, today: string) {
  const studiedToday = days.has(today);
  let streak = 0;
  let day = studiedToday ? today : addDays(today, -1);
  while (days.has(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return { streak, studiedToday };
}
