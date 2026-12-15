import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import { friendships, type RelationshipStatus } from "./friendship";
import { learnedWordCountOf } from "./progress";
import { streakOf } from "./studied-day";
import { learnerDisplayName } from "./learner-name";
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
  /** When the Learner last studied; null when they never have. */
  lastActiveAt: Date | null;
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
      const [{ streak }, learnedWordCount, totalXp, studySeconds, lastActiveAt, relationship] =
        await Promise.all([
          streakOf(db, row.learner, clock.now()),
          learnedWordCountOf(db, learnerId),
          totalXpOf(db, learnerId),
          studySecondsOf(db, learnerId),
          lastActiveOf(db, learnerId),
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
        lastActiveAt,
        isSelf,
        relationship,
      };
    },
  };
}
