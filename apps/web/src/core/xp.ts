import { and, eq, gte, ne, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { getLearner } from "./daily-review";
import { startOfDay, startOfWeek } from "./time";

/** The XP (lá) a Learner has earned: today, this week and ever. */
export type Xp = {
  /** Since 0:00 today, in the Learner's timezone. */
  today: number;
  /** Since 0:00 on Monday this week, in the Learner's timezone. */
  week: number;
  /** Ever, with the XP converted from learning before XP existed. */
  total: number;
};

/** Every lá of the rows summed, 0 when there are none. */
const totalAmount = sql<number>`coalesce(sum(${schema.xpEntry.amount}), 0)`.mapWith(Number);

export function xps({ db, clock }: CoreDeps) {
  return {
    /**
     * The Learner's XP today, this week and in total. XP converted from
     * past learning counts toward the total only.
     */
    async xp(learnerId: string): Promise<Xp> {
      const now = clock.now();
      const learner = await getLearner(db, learnerId);
      // Through gte, so the column maps the Date for the driver; raw sql would not.
      const earned = ne(schema.xpEntry.kind, "conversion");
      const today = and(earned, gte(schema.xpEntry.earnedAt, startOfDay(now, learner.timezone)));
      const week = and(earned, gte(schema.xpEntry.earnedAt, startOfWeek(now, learner.timezone)));
      const [row] = await db
        .select({
          today: sql<number>`coalesce(sum(${schema.xpEntry.amount}) filter (where ${today}), 0)`.mapWith(Number),
          week: sql<number>`coalesce(sum(${schema.xpEntry.amount}) filter (where ${week}), 0)`.mapWith(Number),
          total: totalAmount,
        })
        .from(schema.xpEntry)
        .where(eq(schema.xpEntry.learnerId, learnerId));
      return row;
    },
  };
}

/** Every lá the Learner has ever earned, converted lá included; 0 when none. */
export async function totalXpOf(q: Db, learnerId: string) {
  const [{ total }] = await q
    .select({ total: totalAmount })
    .from(schema.xpEntry)
    .where(eq(schema.xpEntry.learnerId, learnerId));
  return total;
}
