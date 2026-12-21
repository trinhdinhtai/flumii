import { and, count, desc, eq, isNull, lt } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { learnerDisplayName } from "./learner-name";

export type NotificationType = (typeof schema.notification.$inferSelect)["type"];

/** A Notification as its recipient sees it. */
export type Notification = {
  id: string;
  type: NotificationType;
  /** The other Learner it is about, never by email; null when none. */
  learner: { learnerId: string; name: string; image: null | string } | null;
  createdAt: Date;
  read: boolean;
};

/** How long a Notification is kept. */
const NOTIFICATION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Deletes `learnerId`'s Notifications older than 90 days at `now`: done on
 * each read and write of them, so no job has to.
 */
async function deleteExpired(db: Db, learnerId: string, now: Date): Promise<void> {
  await db
    .delete(schema.notification)
    .where(
      and(
        eq(schema.notification.recipientId, learnerId),
        lt(schema.notification.createdAt, new Date(now.getTime() - NOTIFICATION_TTL_MS)),
      ),
    );
}

/** A Notification to store: who it is for, of what type, and when. */
type NewNotification = {
  recipientId: string;
  type: NotificationType;
  /** The other Learner it is about. */
  learnerId: string;
  at: Date;
};

/**
 * Stores a Notification for its recipient. A `friend_request` one points at
 * the Friend Request its `learnerId` sent, so it goes when that does.
 */
export async function notify(db: Db, { recipientId, learnerId, type, at }: NewNotification) {
  await deleteExpired(db, recipientId, at);
  await db.insert(schema.notification).values({
    recipientId,
    type,
    learnerId,
    friendRequestSenderId: type === "friend_request" ? learnerId : null,
    createdAt: at,
  });
}

/** The most Notifications the list holds. */
export const NOTIFICATION_LIMIT = 30;

export function notifications({ db, clock }: CoreDeps) {
  return {
    /** `learnerId`'s NOTIFICATION_LIMIT newest Notifications, newest first. */
    async notifications(learnerId: string): Promise<Notification[]> {
      await deleteExpired(db, learnerId, clock.now());
      const rows = await db
        .select({
          id: schema.notification.id,
          type: schema.notification.type,
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
          createdAt: schema.notification.createdAt,
          readAt: schema.notification.readAt,
        })
        .from(schema.notification)
        .leftJoin(schema.learner, eq(schema.learner.id, schema.notification.learnerId))
        .leftJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(eq(schema.notification.recipientId, learnerId))
        .orderBy(desc(schema.notification.createdAt), desc(schema.notification.id))
        .limit(NOTIFICATION_LIMIT);
      return rows.map((row) => ({
        id: row.id,
        type: row.type,
        learner:
          row.learnerId === null
            ? null
            : {
                learnerId: row.learnerId,
                name: learnerDisplayName(row.name ?? ""),
                image: row.image,
              },
        createdAt: row.createdAt,
        read: row.readAt !== null,
      }));
    },

    /** How many of `learnerId`'s Notifications are not read yet. */
    async unreadNotificationCount(learnerId: string): Promise<number> {
      await deleteExpired(db, learnerId, clock.now());
      const [row] = await db.select({ n: count() }).from(schema.notification).where(unread(learnerId));
      return row.n;
    },

    /** Marks every Notification `learnerId` has as read. */
    async markNotificationsRead(learnerId: string): Promise<void> {
      const now = clock.now();
      await deleteExpired(db, learnerId, now);
      await db.update(schema.notification).set({ readAt: now }).where(unread(learnerId));
    },
  };
}

/** Matches `learnerId`'s Notifications not read yet. */
function unread(learnerId: string) {
  return and(eq(schema.notification.recipientId, learnerId), isNull(schema.notification.readAt));
}
