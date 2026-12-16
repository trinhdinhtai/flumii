import { eq, max } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { friendships, type RelationshipStatus } from "./friendship";
import { learnedWordCountOf } from "./progress";
import { streakOf } from "./studied-day";
import { LearnerNameError, MAX_LEARNER_NAME, learnerDisplayName } from "./learner-name";
import { lastActiveOf, studySecondsOf } from "./study-time";
import { UUID } from "./word-list";
import { totalXpOf } from "./xp";

/**
 * A Learner as every signed-in Learner may see them. Holds no email,
 * Word List or Card.
 */
export type Profile = {
  learnerId: string;
  /** As learnerDisplayName gives it. */
  name: string;
  image: string | null;
  joinedAt: Date;
  streak: number;
  learnedWordCount: number;
  /** Tổng XP: every lá the Learner has ever earned, converted lá included. */
  totalXp: number;
  /** Seconds of Study Time, ever. */
  studySeconds: number;
  /**
   * Last Active: the latest of when the Learner last studied, last signed
   * in or had their session refreshed, and joined.
   */
  lastActiveAt: Date;
  /** Whether the Learner looking is the one shown. */
  isSelf: boolean;
  /** How the Learner looking relates to the one shown; null on their own Profile. */
  relationship: RelationshipStatus | null;
};

export function profiles({ db, clock }: CoreDeps) {
  const { relationshipStatus } = friendships({ db, clock });
  return {
    /**
     * The Profile of the Learner `learnerId`, as the Learner `viewerId`
     * sees it; null when there is no such Learner.
     */
    async profile(viewerId: string, learnerId: string): Promise<Profile | null> {
      // Anything but a uuid would make Postgres throw, and names no one.
      if (!UUID.test(learnerId)) return null;
      const [row] = await db
        .select({
          learner: schema.learner,
          name: schema.user.name,
          image: schema.user.image,
        })
        .from(schema.learner)
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(eq(schema.learner.id, learnerId));
      if (!row) return null;

      const isSelf = viewerId === row.learner.id;
      const [
        { streak },
        learnedWordCount,
        totalXp,
        studySeconds,
        lastStudiedAt,
        lastSignedInAt,
        relationship,
      ] = await Promise.all([
          streakOf(db, row.learner, clock.now()),
          learnedWordCountOf(db, learnerId),
          totalXpOf(db, learnerId),
          studySecondsOf(db, learnerId),
          lastActiveOf(db, learnerId),
          lastSessionOf(db, row.learner.userId),
          isSelf ? null : relationshipStatus(viewerId, row.learner.id),
        ]);
      return {
        learnerId,
        name: learnerDisplayName(row.name),
        image: row.image,
        joinedAt: row.learner.createdAt,
        streak,
        learnedWordCount,
        totalXp,
        studySeconds,
        lastActiveAt: latest(row.learner.createdAt, lastStudiedAt, lastSignedInAt),
        isSelf,
        relationship,
      };
    },

    /**
     * Gives the Learner the name others see on their Profile, trimmed with
     * its runs of spaces made one. Throws LearnerNameError when it is blank
     * or longer than MAX_LEARNER_NAME.
     */
    async renameLearner(learnerId: string, name: string): Promise<void> {
      const tidy = name.trim().replace(/\s+/g, " ");
      if (!tidy || [...tidy].length > MAX_LEARNER_NAME) throw new LearnerNameError();
      const [learner] = await db
        .select({ userId: schema.learner.userId })
        .from(schema.learner)
        .where(eq(schema.learner.id, learnerId));
      if (!learner) throw new Error(`No Learner ${learnerId}`);
      await db
        .update(schema.user)
        .set({ name: tidy, updatedAt: clock.now() })
        .where(eq(schema.user.id, learner.userId));
    },
  };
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
