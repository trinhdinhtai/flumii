import { and, eq, max, ne, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { getLearner } from "./daily-review";
import { localDate } from "./time";

/**
 * The most seconds one report of Study Time may add. A study screen reports
 * about every 30 seconds, so a full report is never this large.
 */
export const MAX_STUDY_REPORT_SECONDS = 60;

export function studyTimes({ db, clock }: CoreDeps) {
  return {
    /**
     * Adds `seconds` of Study Time to the Learner's today, as a study screen
     * reports them (ADR 0011). A report is trusted only so far: at most
     * MAX_STUDY_REPORT_SECONDS, and never more than the real time since the
     * day's report before it.
     */
    async recordStudyTime(learnerId: string, seconds: number): Promise<void> {
      const reported = Number.isFinite(seconds)
        ? Math.min(Math.floor(seconds), MAX_STUDY_REPORT_SECONDS)
        : 0;
      if (reported <= 0) return;
      const now = clock.now();
      const learner = await getLearner(db, learnerId);
      await db
        .insert(schema.studyTime)
        .values({
          learnerId,
          day: localDate(now, learner.timezone),
          seconds: reported,
          lastRecordedAt: now,
        })
        .onConflictDoUpdate({
          target: [schema.studyTime.learnerId, schema.studyTime.day],
          set: {
            seconds: sql`${schema.studyTime.seconds} + least(
              excluded.seconds,
              greatest(0, floor(extract(epoch from excluded.last_recorded_at - ${schema.studyTime.lastRecordedAt})))::int
            )`,
            lastRecordedAt: sql`greatest(excluded.last_recorded_at, ${schema.studyTime.lastRecordedAt})`,
          },
        });
    },
  };
}

/** Every second of Study Time the Learner has, 0 when none. */
export async function studySecondsOf(q: Db, learnerId: string) {
  const [{ total }] = await q
    .select({
      total: sql<number>`coalesce(sum(${schema.studyTime.seconds}), 0)`.mapWith(Number),
    })
    .from(schema.studyTime)
    .where(eq(schema.studyTime.learnerId, learnerId));
  return total;
}

/**
 * When the Learner last studied: the latest XP they earned, converted XP
 * aside, or Study Time recorded. Null when they never have.
 */
export async function lastActiveOf(q: Db, learnerId: string): Promise<Date | null> {
  const [[xp], [time]] = await Promise.all([
    q
      .select({ at: max(schema.xpEntry.earnedAt) })
      .from(schema.xpEntry)
      .where(
        and(eq(schema.xpEntry.learnerId, learnerId), ne(schema.xpEntry.kind, "conversion")),
      ),
    q
      .select({ at: max(schema.studyTime.lastRecordedAt) })
      .from(schema.studyTime)
      .where(eq(schema.studyTime.learnerId, learnerId)),
  ]);
  const times = [xp.at, time.at].filter((at): at is Date => at !== null);
  if (times.length === 0) return null;
  return new Date(Math.max(...times.map((at) => at.getTime())));
}
