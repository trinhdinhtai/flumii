import { eq, max } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { Db } from ".";
import { lastActiveOf } from "./study-time";

/**
 * When the Learner was last active: the latest of when they joined, last
 * studied, and last signed in or had a session refreshed.
 */
export async function lastActiveAtOf(
  q: Db,
  learner: { id: string; userId: string; createdAt: Date },
): Promise<Date> {
  const [lastStudiedAt, lastSignedInAt] = await Promise.all([
    lastActiveOf(q, learner.id),
    lastSessionOf(q, learner.userId),
  ]);
  return latest(learner.createdAt, lastStudiedAt, lastSignedInAt);
}

/** When the user last signed in or had a session refreshed; null when never. */
async function lastSessionOf(q: Db, userId: string): Promise<Date | null> {
  const [{ at }] = await q
    .select({ at: max(schema.session.updatedAt) })
    .from(schema.session)
    .where(eq(schema.session.userId, userId));
  return at;
}

function latest(first: Date, ...rest: (Date | null)[]): Date {
  return rest.reduce<Date>((a, b) => (b && b > a ? b : a), first);
}
