import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  ne,
  notExists,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { alias, union, unionAll } from "drizzle-orm/pg-core";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { isUniqueViolation } from "./db-errors";
import { foldedSql, foldName } from "./folded-name";
import { lastActiveAtOf } from "./last-active";
import { learnerDisplayName } from "./learner-name";
import { notify } from "./notification";
import { streakFrom } from "./studied-day";
import { localDate } from "./time";
import { UUID } from "./word-list";

/**
 * How the Learner looking sees another Learner: `none` (chưa là bạn),
 * `sent` (đã gửi lời mời), `received` (đang chờ mình chấp nhận) or
 * `friends` (đã là bạn).
 */
export type RelationshipStatus = "none" | "sent" | "received" | "friends";

/** How many characters a name search needs, spaces around them aside. */
export const SEARCH_MIN_LENGTH = 2;

/** `query` as a name search looks for it: trimmed and folded. */
function searchTerm(query: string) {
  return foldName(query.trim());
}

/** Whether `query` is long enough for a name search to look for. */
export function isSearchable(query: string): boolean {
  return [...searchTerm(query)].length >= SEARCH_MIN_LENGTH;
}

/** The most Learners a name search gives. */
export const SEARCH_LIMIT = 20;

/** The most Learners Friend Suggestions give. */
export const SUGGESTION_LIMIT = 10;

/** How recent Study Time must be for a Learner with no friend in common to be suggested. */
const ACTIVE_WITHIN_DAYS = 30;

/** How many friends a page of the friend list holds. */
export const FRIENDS_PER_PAGE = 20;

/** Another Learner as a list shows them: never their email. */
type LearnerSummary = {
  learnerId: string;
  /** As learnerDisplayName gives it. */
  name: string;
  image: string | null;
};

export type Friend = LearnerSummary & {
  /** When the Friendship began. */
  since: Date;
  /** The friend's Streak, and whether today counts in it yet. */
  streak: number;
  studiedToday: boolean;
};

export type FriendPage = {
  friends: Friend[];
  /** How many friends the Learner has in all, or that match the query. */
  total: number;
  page: number;
  pageCount: number;
};

/** A Friend Request waiting for the Learner, with who sent it and when they were last active. */
export type IncomingFriendRequest = LearnerSummary & { sentAt: Date; lastActiveAt: Date };

/**
 * A Learner Friend Suggestions offer, with how many friends they share with
 * the Learner and when they last studied, within ACTIVE_WITHIN_DAYS, or null.
 */
export type FriendSuggestion = LearnerSummary & {
  mutualFriendCount: number;
  lastStudiedAt: Date | null;
};

/**
 * A Friend Request the Learner sent, still waiting, with who it went to and
 * when they were last active.
 */
export type OutgoingFriendRequest = LearnerSummary & { sentAt: Date; lastActiveAt: Date };

/** A Learner a name search found, with how the searcher sees them. */
export type FoundLearner = LearnerSummary & { status: RelationshipStatus };

export type LearnerSearch = {
  learners: FoundLearner[];
  /** More Learners match than the search gives. */
  hasMore: boolean;
};

export class SelfFriendRequestError extends Error {
  constructor() {
    super("A Learner cannot send a Friend Request to themselves");
    this.name = "SelfFriendRequestError";
  }
}

export class LearnerNotFoundError extends Error {
  constructor() {
    super("There is no such Learner");
    this.name = "LearnerNotFoundError";
  }
}

export class FriendRequestNotFoundError extends Error {
  constructor() {
    super("There is no such Friend Request waiting for this Learner");
    this.name = "FriendRequestNotFoundError";
  }
}

export class FriendshipNotFoundError extends Error {
  constructor() {
    super("These Learners are not friends");
    this.name = "FriendshipNotFoundError";
  }
}

/** How long after a decline the sender must wait to invite the same Learner again. */
const DECLINE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The recipient declined this Learner's last Friend Request less than 7
 * days ago; `retryAt` is when they can invite again.
 */
export class FriendRequestCooldownError extends Error {
  constructor(readonly retryAt: Date) {
    super(`This Learner can send that Friend Request again from ${retryAt.toISOString()}`);
    this.name = "FriendRequestCooldownError";
  }
}

export function friendships({ db, clock }: CoreDeps) {
  /**
   * Accepts the Friend Request `senderId` sent `learnerId`: the two
   * become friends, and the sender is told.
   */
  async function acceptFriendRequest(learnerId: string, senderId: string): Promise<void> {
    await db.transaction(async (tx) => {
      const acceptedAt = clock.now();
      await deleteRequest(tx, senderId, learnerId);
      await tx
        .insert(schema.friendship)
        .values({ ...pair(learnerId, senderId), createdAt: acceptedAt })
        .onConflictDoNothing();
      await notify(tx, {
        recipientId: senderId,
        type: "friend_request_accepted",
        learnerId,
        at: acceptedAt,
      });
    });
  }

  return {
    acceptFriendRequest,

    /**
     * Declines the Friend Request `senderId` sent `learnerId`: it is gone,
     * and the sender is not told.
     */
    async declineFriendRequest(learnerId: string, senderId: string): Promise<void> {
      const declinedAt = clock.now();
      await db.transaction(async (tx) => {
        await deleteRequest(tx, senderId, learnerId);
        await tx
          .insert(schema.friendRequestDecline)
          .values({ senderId, recipientId: learnerId, declinedAt })
          .onConflictDoUpdate({
            target: [schema.friendRequestDecline.senderId, schema.friendRequestDecline.recipientId],
            set: { declinedAt },
          });
      });
    },

    /** Withdraws the Friend Request `learnerId` sent `recipientId`, still waiting. */
    async withdrawFriendRequest(learnerId: string, recipientId: string): Promise<void> {
      await deleteRequest(db, learnerId, recipientId);
    },

    /**
     * Ends the Friendship between `learnerId` and `friendId`: both are
     * back to not yet friends and may invite each other again at once,
     * whatever either declined before; `friendId` is not told.
     */
    async removeFriend(learnerId: string, friendId: string): Promise<void> {
      if (!UUID.test(learnerId) || !UUID.test(friendId)) throw new FriendshipNotFoundError();
      await db.transaction(async (tx) => {
        const deleted = await tx
          .delete(schema.friendship)
          .where(pairIs(learnerId, friendId))
          .returning({ learnerAId: schema.friendship.learnerAId });
        if (deleted.length === 0) throw new FriendshipNotFoundError();
        const { friendRequestDecline: decline } = schema;
        await tx
          .delete(decline)
          .where(
            or(
              and(eq(decline.senderId, learnerId), eq(decline.recipientId, friendId)),
              and(eq(decline.senderId, friendId), eq(decline.recipientId, learnerId)),
            ),
          );
      });
    },

    /**
     * Sends a Friend Request from `learnerId` to `otherId`, and gives the
     * Relationship Status it leaves. Sending again, or to a friend, changes
     * nothing; when `otherId` has already invited `learnerId`, it accepts
     * that Friend Request instead.
     */
    async sendFriendRequest(learnerId: string, otherId: string): Promise<RelationshipStatus> {
      if (!UUID.test(otherId)) throw new LearnerNotFoundError();
      if (learnerId.toLowerCase() === otherId.toLowerCase()) {
        throw new SelfFriendRequestError();
      }
      const [other] = await db
        .select({ id: schema.learner.id })
        .from(schema.learner)
        .where(eq(schema.learner.id, otherId));
      if (!other) throw new LearnerNotFoundError();

      const status = await statusOf(db, learnerId, other.id);
      if (status === "received") {
        await acceptFriendRequest(learnerId, other.id);
        return "friends";
      }
      if (status !== "none") return status;
      const [decline] = await db
        .select({ declinedAt: schema.friendRequestDecline.declinedAt })
        .from(schema.friendRequestDecline)
        .where(
          and(
            eq(schema.friendRequestDecline.senderId, learnerId),
            eq(schema.friendRequestDecline.recipientId, other.id),
          ),
        );
      if (decline) {
        const retryAt = new Date(decline.declinedAt.getTime() + DECLINE_COOLDOWN_MS);
        if (clock.now() < retryAt) throw new FriendRequestCooldownError(retryAt);
      }
      try {
        await db.transaction(async (tx) => {
          const sentAt = clock.now();
          await tx
            .insert(schema.friendRequest)
            .values({ senderId: learnerId, recipientId: other.id, createdAt: sentAt });
          await notify(tx, {
            recipientId: other.id,
            type: "friend_request",
            learnerId,
            at: sentAt,
          });
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // The other invited this Learner at the same moment: inviting back
        // counts as accepting, as it does when the two do not cross.
        if ((await statusOf(db, learnerId, other.id)) === "received") {
          await acceptFriendRequest(learnerId, other.id);
          return "friends";
        }
      }
      return statusOf(db, learnerId, other.id);
    },

    /** The Relationship Status between `viewerId` and `otherId`, as `viewerId` sees it. */
    async relationshipStatus(viewerId: string, otherId: string): Promise<RelationshipStatus> {
      return statusOf(db, viewerId, otherId);
    },

    /**
     * The Relationship Status of each of `otherIds`, as `viewerId` sees
     * them, keyed by the ids given; for lists, in two queries in all.
     */
    relationshipStatuses(viewerId: string, otherIds: string[]) {
      return statusesOf(db, viewerId, otherIds);
    },

    /**
     * A page of `learnerId`'s friends, newest Friendship first; with
     * `query`, only those whose name holds it, accents and letter case
     * aside. A page past either end gives the nearest page there is.
     */
    async friends(
      learnerId: string,
      { page = 1, query = "" }: { page?: number; query?: string } = {},
    ): Promise<FriendPage> {
      const term = searchTerm(query);
      const friendId = sql`case when ${schema.friendship.learnerAId} = ${learnerId}
        then ${schema.friendship.learnerBId} else ${schema.friendship.learnerAId} end`;
      const mine = and(
        or(
          eq(schema.friendship.learnerAId, learnerId),
          eq(schema.friendship.learnerBId, learnerId),
        ),
        term ? sql`strpos(${foldedSql(schema.user.name)}, ${term}) > 0` : undefined,
      );
      const [{ total }] = await db
        .select({ total: count() })
        .from(schema.friendship)
        .innerJoin(schema.learner, eq(schema.learner.id, friendId))
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(mine);
      const pageCount = Math.max(1, Math.ceil(total / FRIENDS_PER_PAGE));
      const current = Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);

      const rows = await db
        .select({
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
          since: schema.friendship.createdAt,
          timezone: schema.learner.timezone,
        })
        .from(schema.friendship)
        .innerJoin(schema.learner, eq(schema.learner.id, friendId))
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(mine)
        .orderBy(desc(schema.friendship.createdAt), schema.learner.id)
        .limit(FRIENDS_PER_PAGE)
        .offset((current - 1) * FRIENDS_PER_PAGE);

      // Every Studied Day of the page's friends, in one query.
      const studied = rows.length
        ? await db
            .select({ learnerId: schema.studiedDay.learnerId, day: schema.studiedDay.day })
            .from(schema.studiedDay)
            .where(
              inArray(
                schema.studiedDay.learnerId,
                rows.map((row) => row.learnerId),
              ),
            )
        : [];
      const daysOf = new Map<string, Set<string>>();
      for (const { learnerId: id, day } of studied) {
        if (!daysOf.has(id)) daysOf.set(id, new Set());
        daysOf.get(id)!.add(day);
      }
      const now = clock.now();

      return {
        friends: rows.map(({ timezone, ...row }) => ({
          ...row,
          name: learnerDisplayName(row.name),
          ...streakFrom(daysOf.get(row.learnerId) ?? new Set(), localDate(now, timezone)),
        })),
        total,
        page: current,
        pageCount,
      };
    },

    /**
     * The Learners whose name holds `query`, as `viewerId` searches them:
     * accents and letter case aside, each with how `viewerId` sees them.
     * Names that start with it come first, then friends, then by name;
     * never `viewerId`, a nameless Learner, or anyone by email. A query of
     * fewer than SEARCH_MIN_LENGTH characters finds nobody.
     */
    async searchLearners(viewerId: string, query: string): Promise<LearnerSearch> {
      if (!isSearchable(query)) return { learners: [], hasMore: false };
      const term = searchTerm(query);
      const name = foldedSql(schema.user.name);
      const rows = await db
        .select({
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
        })
        .from(schema.learner)
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        // A blank name holds no term: a term has a character besides spaces.
        .where(and(sql`strpos(${name}, ${term}) > 0`, ne(schema.learner.id, viewerId)))
        .orderBy(
          sql`strpos(${name}, ${term}) = 1 desc`,
          sql`exists (
            select 1 from ${schema.friendship}
            where ${or(
              and(
                eq(schema.friendship.learnerAId, viewerId),
                eq(schema.friendship.learnerBId, schema.learner.id),
              ),
              and(
                eq(schema.friendship.learnerBId, viewerId),
                eq(schema.friendship.learnerAId, schema.learner.id),
              ),
            )}
          ) desc`,
          sql`${name} collate "C"`,
          schema.learner.id,
        )
        // One past the limit, to tell whether more match.
        .limit(SEARCH_LIMIT + 1);
      const found = rows.slice(0, SEARCH_LIMIT);
      const statuses = await statusesOf(
        db,
        viewerId,
        found.map((row) => row.learnerId),
      );
      return {
        learners: found.map((row) => ({
          ...row,
          name: learnerDisplayName(row.name),
          status: statuses.get(row.learnerId)!,
        })),
        hasMore: rows.length > SEARCH_LIMIT,
      };
    },

    /**
     * Learners `learnerId` may want to befriend: those sharing the most
     * friends with them first, then, to fill the list, those with the most
     * recent Study Time in the last ACTIVE_WITHIN_DAYS days. Never
     * `learnerId`, a friend, a nameless Learner, anyone with a Friend
     * Request waiting either way, or anyone either of them declined.
     */
    async friendSuggestions(learnerId: string): Promise<FriendSuggestion[]> {
      const f = schema.friendship;
      const myFriends = db
        .select({
          id: sql`case when ${f.learnerAId} = ${learnerId} then ${f.learnerBId} else ${f.learnerAId} end`,
        })
        .from(f)
        .where(or(eq(f.learnerAId, learnerId), eq(f.learnerBId, learnerId)));

      // Only two kinds of Learner can be suggested, so only they are looked
      // at: friends of friends, once per friend in common…
      const theirs = alias(schema.friendship, "their_friendship");
      const friendOfFriend = db.$with("friend_of_friend").as(
        unionAll(
          db
            .select({ id: sql<string>`${theirs.learnerBId}`.as("fof_id") })
            .from(theirs)
            .where(inArray(theirs.learnerAId, myFriends)),
          db
            .select({ id: sql<string>`${theirs.learnerAId}`.as("fof_id") })
            .from(theirs)
            .where(inArray(theirs.learnerBId, myFriends)),
        ),
      );
      const mutual = db.$with("mutual").as(
        db
          .select({
            id: sql<string>`${friendOfFriend.id}`.as("mutual_id"),
            count: sql<number>`count(*)::int`.as("mutual_count"),
          })
          .from(friendOfFriend)
          .groupBy(friendOfFriend.id),
      );
      // …and Learners with Study Time lately.
      const activeSince = new Date(clock.now().getTime() - ACTIVE_WITHIN_DAYS * 86_400_000);
      const active = db.$with("active").as(
        db
          .select({
            id: sql<string>`${schema.studyTime.learnerId}`.as("active_id"),
            lastStudiedAt: sql<Date>`max(${schema.studyTime.lastRecordedAt})`.as("last_studied_at"),
          })
          .from(schema.studyTime)
          .where(gte(schema.studyTime.lastRecordedAt, activeSince))
          .groupBy(schema.studyTime.learnerId),
      );
      const candidate = db.$with("candidate").as(
        union(
          db.select({ id: sql<string>`${mutual.id}`.as("candidate_id") }).from(mutual),
          db.select({ id: sql<string>`${active.id}`.as("candidate_id") }).from(active),
        ),
      );

      const r = schema.friendRequest;
      const d = schema.friendRequestDecline;
      const requestEitherWay = db
        .select({ one: sql`1` })
        .from(r)
        .where(
          or(
            and(eq(r.senderId, learnerId), eq(r.recipientId, schema.learner.id)),
            and(eq(r.senderId, schema.learner.id), eq(r.recipientId, learnerId)),
          ),
        );
      const declineEitherWay = db
        .select({ one: sql`1` })
        .from(d)
        .where(
          or(
            and(eq(d.senderId, learnerId), eq(d.recipientId, schema.learner.id)),
            and(eq(d.senderId, schema.learner.id), eq(d.recipientId, learnerId)),
          ),
        );

      const mutualFriendCount = sql<number>`coalesce(${mutual.count}, 0)`;
      const rows = await db
        .with(friendOfFriend, mutual, active, candidate)
        .select({
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
          mutualFriendCount,
          lastStudiedAt: sql<Date | null>`${active.lastStudiedAt}`.mapWith(
            schema.studyTime.lastRecordedAt,
          ),
        })
        .from(candidate)
        .innerJoin(schema.learner, eq(schema.learner.id, candidate.id))
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .leftJoin(mutual, eq(mutual.id, candidate.id))
        .leftJoin(active, eq(active.id, candidate.id))
        .where(
          and(
            ne(schema.learner.id, learnerId),
            notInArray(schema.learner.id, myFriends),
            notExists(requestEitherWay),
            notExists(declineEitherWay),
            sql`btrim(${schema.user.name}) <> ''`,
          ),
        )
        .orderBy(
          sql`${mutualFriendCount} desc`,
          sql`${active.lastStudiedAt} desc nulls last`,
          schema.learner.id,
        )
        .limit(SUGGESTION_LIMIT);
      return rows.map((row) => ({ ...row, name: learnerDisplayName(row.name) }));
    },

    /** The Friend Requests waiting for `learnerId` to answer, newest first. */
    async incomingFriendRequests(learnerId: string): Promise<IncomingFriendRequest[]> {
      const rows = await db
        .select({
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
          sentAt: schema.friendRequest.createdAt,
          userId: schema.learner.userId,
          createdAt: schema.learner.createdAt,
        })
        .from(schema.friendRequest)
        .innerJoin(schema.learner, eq(schema.learner.id, schema.friendRequest.senderId))
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(eq(schema.friendRequest.recipientId, learnerId))
        .orderBy(desc(schema.friendRequest.createdAt), schema.learner.id);
      return withLastActive(db, rows);
    },

    /** The Friend Requests `learnerId` sent that still wait for an answer, newest first. */
    async outgoingFriendRequests(learnerId: string): Promise<OutgoingFriendRequest[]> {
      const rows = await db
        .select({
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
          sentAt: schema.friendRequest.createdAt,
          userId: schema.learner.userId,
          createdAt: schema.learner.createdAt,
        })
        .from(schema.friendRequest)
        .innerJoin(schema.learner, eq(schema.learner.id, schema.friendRequest.recipientId))
        .innerJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(eq(schema.friendRequest.senderId, learnerId))
        .orderBy(desc(schema.friendRequest.createdAt), schema.learner.id);
      return withLastActive(db, rows);
    },

    /** How many Friend Requests wait for `learnerId` to answer. */
    async incomingFriendRequestCount(learnerId: string): Promise<number> {
      const [row] = await db
        .select({ n: count() })
        .from(schema.friendRequest)
        .where(eq(schema.friendRequest.recipientId, learnerId));
      return row.n;
    },
  };
}

/** Friend Request rows as the lists give them, each with when its Learner was last active. */
function withLastActive(
  db: Db,
  rows: {
    learnerId: string;
    name: string;
    image: string | null;
    sentAt: Date;
    userId: string;
    createdAt: Date;
  }[],
) {
  return Promise.all(
    rows.map(async ({ userId, createdAt, ...row }) => ({
      ...row,
      name: learnerDisplayName(row.name),
      lastActiveAt: await lastActiveAtOf(db, { id: row.learnerId, userId, createdAt }),
    })),
  );
}

/**
 * Deletes the Friend Request from `senderId` to `recipientId`, or throws
 * FriendRequestNotFoundError when none is waiting.
 */
async function deleteRequest(db: Db, senderId: string, recipientId: string): Promise<void> {
  if (!UUID.test(senderId) || !UUID.test(recipientId)) throw new FriendRequestNotFoundError();
  const deleted = await db
    .delete(schema.friendRequest)
    .where(
      and(
        eq(schema.friendRequest.senderId, senderId),
        eq(schema.friendRequest.recipientId, recipientId),
      ),
    )
    .returning({ senderId: schema.friendRequest.senderId });
  if (deleted.length === 0) throw new FriendRequestNotFoundError();
}

/** The two Learners as a Friendship row stores them, the smaller id first. */
function pair(one: string, other: string) {
  [one, other] = [one.toLowerCase(), other.toLowerCase()];
  const [learnerAId, learnerBId] = one < other ? [one, other] : [other, one];
  return { learnerAId, learnerBId };
}

/** Matches the Friendship row of the two Learners. */
function pairIs(one: string, other: string) {
  const { learnerAId, learnerBId } = pair(one, other);
  return and(
    eq(schema.friendship.learnerAId, learnerAId),
    eq(schema.friendship.learnerBId, learnerBId),
  );
}

async function statusOf(db: Db, viewerId: string, otherId: string): Promise<RelationshipStatus> {
  return (await statusesOf(db, viewerId, [otherId])).get(otherId)!;
}

/** The Relationship Status of each of `otherIds`, as `viewerId` sees it. */
async function statusesOf(
  db: Db,
  viewerId: string,
  otherIds: string[],
): Promise<Map<string, RelationshipStatus>> {
  const ids = otherIds.filter((id) => UUID.test(id));
  const statuses = new Map<string, RelationshipStatus>(otherIds.map((id) => [id, "none"]));
  if (ids.length === 0) return statuses;
  // Ids as given, by the lower-case form Postgres hands back.
  const given = new Map(otherIds.map((id) => [id.toLowerCase(), id]));
  const set = (id: string, status: RelationshipStatus) => {
    const key = given.get(id.toLowerCase());
    if (key !== undefined) statuses.set(key, status);
  };

  const requests = await db
    .select({
      senderId: schema.friendRequest.senderId,
      recipientId: schema.friendRequest.recipientId,
    })
    .from(schema.friendRequest)
    .where(
      or(
        and(
          eq(schema.friendRequest.senderId, viewerId),
          inArray(schema.friendRequest.recipientId, ids),
        ),
        and(
          eq(schema.friendRequest.recipientId, viewerId),
          inArray(schema.friendRequest.senderId, ids),
        ),
      ),
    );
  for (const r of requests) {
    if (r.senderId === viewerId) set(r.recipientId, "sent");
    else set(r.senderId, "received");
  }

  const friendships = await db
    .select({ a: schema.friendship.learnerAId, b: schema.friendship.learnerBId })
    .from(schema.friendship)
    .where(
      or(
        and(eq(schema.friendship.learnerAId, viewerId), inArray(schema.friendship.learnerBId, ids)),
        and(eq(schema.friendship.learnerBId, viewerId), inArray(schema.friendship.learnerAId, ids)),
      ),
    );
  for (const f of friendships) set(f.a === viewerId ? f.b : f.a, "friends");
  return statuses;
}
