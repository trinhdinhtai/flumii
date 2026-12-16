import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FriendRequestCooldownError,
  FriendRequestNotFoundError,
  FriendshipNotFoundError,
  isSearchable,
  LearnerNotFoundError,
  SelfFriendRequestError,
  SUGGESTION_LIMIT,
} from "./friendship";
import { createTestCore, deckFile } from "./testing";

async function setUp() {
  const test = await createTestCore({ now: new Date("2026-12-01T08:00:00Z") });
  const learner = async (email: string, name = "") =>
    (await test.core.ensureLearner(await test.signUp(email, name))).id;
  return { ...test, learner };
}

describe("Friend Request", () => {
  it("shows as sent to the sender and as received to the recipient", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");

    expect(await core.relationshipStatus(lan, minh)).toBe("none");
    await core.sendFriendRequest(lan, minh);

    expect(await core.relationshipStatus(lan, minh)).toBe("sent");
    expect(await core.relationshipStatus(minh, lan)).toBe("received");
  });

  it("makes both Learners friends once accepted", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.acceptFriendRequest(minh, lan);

    expect(await core.relationshipStatus(lan, minh)).toBe("friends");
    expect(await core.relationshipStatus(minh, lan)).toBe("friends");
  });

  it("cannot be sent to oneself", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");

    await expect(core.sendFriendRequest(lan, lan)).rejects.toThrow(
      SelfFriendRequestError,
    );
  });

  it("cannot be sent to a Learner who does not exist", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");

    await expect(core.sendFriendRequest(lan, randomUUID())).rejects.toThrow(
      LearnerNotFoundError,
    );
    await expect(core.sendFriendRequest(lan, "khong-phai-id")).rejects.toThrow(
      LearnerNotFoundError,
    );
  });

  it("is sent only once, however often the sender asks", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");

    await core.sendFriendRequest(lan, minh);
    await core.sendFriendRequest(lan, minh);

    expect(await core.relationshipStatus(lan, minh)).toBe("sent");
    expect(await core.incomingFriendRequestCount(minh)).toBe(1);
  });

  it("changes nothing when sent to a friend", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.acceptFriendRequest(minh, lan);

    await core.sendFriendRequest(minh, lan);

    expect(await core.relationshipStatus(lan, minh)).toBe("friends");
    expect(await core.incomingFriendRequestCount(lan)).toBe(0);
  });

  it("counts as accepting when the recipient invites the sender back", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.sendFriendRequest(minh, lan);

    expect(await core.relationshipStatus(lan, minh)).toBe("friends");
    expect(await core.incomingFriendRequestCount(minh)).toBe(0);
  });

  it("cannot be accepted when there is none", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    // Only the recipient can accept.
    await expect(core.acceptFriendRequest(lan, minh)).rejects.toThrow(
      FriendRequestNotFoundError,
    );
    expect(await core.relationshipStatus(lan, minh)).toBe("sent");
  });
});

describe("Declining a Friend Request", () => {
  it("leaves both Learners as not yet friends", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.declineFriendRequest(minh, lan);

    expect(await core.relationshipStatus(lan, minh)).toBe("none");
    expect(await core.relationshipStatus(minh, lan)).toBe("none");
    expect(await core.incomingFriendRequests(minh)).toEqual([]);
  });

  it("can only be done by the recipient, to a request that is waiting", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await expect(core.declineFriendRequest(lan, minh)).rejects.toThrow(
      FriendRequestNotFoundError,
    );
    await expect(core.declineFriendRequest(minh, "khong-phai-id")).rejects.toThrow(
      FriendRequestNotFoundError,
    );
    expect(await core.relationshipStatus(lan, minh)).toBe("sent");
  });

  it("keeps the sender from inviting again for 7 days", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.declineFriendRequest(minh, lan);

    clock.set(new Date("2026-12-08T07:59:59Z"));
    const early = core.sendFriendRequest(lan, minh);
    await expect(early).rejects.toThrow(FriendRequestCooldownError);
    await expect(early).rejects.toMatchObject({
      retryAt: new Date("2026-12-08T08:00:00Z"),
    });
    expect(await core.relationshipStatus(lan, minh)).toBe("none");

    clock.set(new Date("2026-12-08T08:00:00Z"));
    expect(await core.sendFriendRequest(lan, minh)).toBe("sent");
  });

  it("counts the 7 days from the latest decline", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.declineFriendRequest(minh, lan);
    clock.set(new Date("2026-12-10T08:00:00Z"));
    await core.sendFriendRequest(lan, minh);
    await core.declineFriendRequest(minh, lan);

    clock.set(new Date("2026-12-17T07:59:59Z"));
    await expect(core.sendFriendRequest(lan, minh)).rejects.toThrow(
      FriendRequestCooldownError,
    );
    clock.set(new Date("2026-12-17T08:00:00Z"));
    expect(await core.sendFriendRequest(lan, minh)).toBe("sent");
  });

  it("does not keep the recipient from inviting the sender", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.declineFriendRequest(minh, lan);

    expect(await core.sendFriendRequest(minh, lan)).toBe("sent");
  });

  it("still lets the declined sender accept by inviting back", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.declineFriendRequest(minh, lan);
    await core.sendFriendRequest(minh, lan);

    expect(await core.sendFriendRequest(lan, minh)).toBe("friends");
    expect(await core.relationshipStatus(minh, lan)).toBe("friends");
  });
});

describe("Withdrawing a Friend Request", () => {
  it("leaves both Learners as not yet friends, and the sender free to invite again", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.withdrawFriendRequest(lan, minh);

    expect(await core.relationshipStatus(lan, minh)).toBe("none");
    expect(await core.relationshipStatus(minh, lan)).toBe("none");
    expect(await core.incomingFriendRequestCount(minh)).toBe(0);
    expect(await core.sendFriendRequest(lan, minh)).toBe("sent");
  });

  it("can only be done by the sender, to a request that is waiting", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await expect(core.withdrawFriendRequest(minh, lan)).rejects.toThrow(
      FriendRequestNotFoundError,
    );
    await expect(core.withdrawFriendRequest(lan, "khong-phai-id")).rejects.toThrow(
      FriendRequestNotFoundError,
    );
    expect(await core.relationshipStatus(lan, minh)).toBe("sent");
  });
});

describe("Unfriending", () => {
  it("leaves both Learners as not yet friends, free to invite each other again at once", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.acceptFriendRequest(minh, lan);

    await core.removeFriend(minh, lan);

    expect(await core.relationshipStatus(lan, minh)).toBe("none");
    expect(await core.relationshipStatus(minh, lan)).toBe("none");
    expect((await core.friends(lan)).total).toBe(0);
    expect(await core.sendFriendRequest(minh, lan)).toBe("sent");
    await core.withdrawFriendRequest(minh, lan);
    expect(await core.sendFriendRequest(lan, minh)).toBe("sent");
  });

  it("lets either Learner invite again at once, even after an earlier decline", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);
    await core.declineFriendRequest(minh, lan);
    await core.sendFriendRequest(minh, lan);
    await core.acceptFriendRequest(lan, minh);

    await core.removeFriend(minh, lan);

    expect(await core.sendFriendRequest(lan, minh)).toBe("sent");
  });

  it("can only end a Friendship there is", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await expect(core.removeFriend(lan, minh)).rejects.toThrow(FriendshipNotFoundError);
    await expect(core.removeFriend(lan, "khong-phai-id")).rejects.toThrow(
      FriendshipNotFoundError,
    );
    expect(await core.relationshipStatus(lan, minh)).toBe("sent");
  });
});

describe("Friend Requests waiting", () => {
  it("lists the requests sent to a Learner, newest first, with who sent them", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "  Minh  ");
    const blank = await learner("an@example.com");
    const other = await learner("hoa@example.com", "Hoa");
    await core.sendFriendRequest(minh, lan);
    clock.set(new Date("2026-12-02T08:00:00Z"));
    await core.sendFriendRequest(blank, lan);
    await core.sendFriendRequest(lan, other);

    expect(await core.incomingFriendRequests(lan)).toEqual([
      {
        learnerId: blank,
        name: "Người học Flumii",
        image: null,
        sentAt: new Date("2026-12-02T08:00:00Z"),
        lastActiveAt: new Date("2026-12-01T08:00:00Z"),
      },
      {
        learnerId: minh,
        name: "Minh",
        image: null,
        sentAt: new Date("2026-12-01T08:00:00Z"),
        lastActiveAt: new Date("2026-12-01T08:00:00Z"),
      },
    ]);
    expect(await core.incomingFriendRequestCount(lan)).toBe(2);
    expect(await core.incomingFriendRequests(other)).toHaveLength(1);
  });

  it("drops a request once it is accepted", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(minh, lan);

    await core.acceptFriendRequest(lan, minh);

    expect(await core.incomingFriendRequests(lan)).toEqual([]);
    expect(await core.incomingFriendRequestCount(lan)).toBe(0);
  });
});

describe("Friend suggestions", () => {
  /** Makes `one` and `other` friends. */
  async function befriend(core: Awaited<ReturnType<typeof setUp>>["core"], one: string, other: string) {
    await core.sendFriendRequest(one, other);
    await core.acceptFriendRequest(other, one);
  }

  it("puts friends of friends first, most friends in common first", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const hoa = await learner("hoa@example.com", "Hoa");
    const an = await learner("an@example.com", "An");
    const binh = await learner("binh@example.com", "Bình");
    await befriend(core, lan, minh);
    await befriend(core, lan, hoa);
    await befriend(core, minh, an);
    await befriend(core, minh, binh);
    await befriend(core, hoa, binh);

    expect(await core.friendSuggestions(lan)).toEqual([
      { learnerId: binh, name: "Bình", image: null, mutualFriendCount: 2, lastStudiedAt: null },
      { learnerId: an, name: "An", image: null, mutualFriendCount: 1, lastStudiedAt: null },
    ]);
  });

  it("fills up with Learners who studied lately, the most recent first", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const hoa = await learner("hoa@example.com", "Hoa");
    const stale = await learner("an@example.com", "An");
    await learner("binh@example.com", "Bình");
    await core.recordStudyTime(stale, 60);
    clock.set(new Date("2027-01-15T08:00:00Z"));
    await core.recordStudyTime(minh, 60);
    clock.set(new Date("2027-01-16T08:00:00Z"));
    await core.recordStudyTime(hoa, 60);

    const suggestions = await core.friendSuggestions(lan);
    expect(suggestions.map((s) => [s.learnerId, s.lastStudiedAt])).toEqual([
      [hoa, new Date("2027-01-16T08:00:00Z")],
      [minh, new Date("2027-01-15T08:00:00Z")],
    ]);
  });

  it("leaves out friends, pending requests, declines and nameless Learners", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const friend = await learner("friend@example.com", "Bạn");
    const sent = await learner("sent@example.com", "Đã mời");
    const received = await learner("received@example.com", "Mời mình");
    const declined = await learner("declined@example.com", "Từ chối");
    const nameless = await learner("nameless@example.com");
    const active = await learner("active@example.com", "Chăm học");
    await befriend(core, lan, friend);
    await core.sendFriendRequest(lan, sent);
    await core.sendFriendRequest(received, lan);
    await core.sendFriendRequest(lan, declined);
    await core.declineFriendRequest(declined, lan);
    for (const id of [lan, friend, sent, received, declined, nameless, active]) {
      await core.recordStudyTime(id, 60);
    }

    expect((await core.friendSuggestions(lan)).map((s) => s.learnerId)).toEqual([active]);
  });

  it("gives at most SUGGESTION_LIMIT Learners", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    for (let i = 0; i <= SUGGESTION_LIMIT; i++) {
      await core.recordStudyTime(await learner(`hoc${i}@example.com`, `Học ${i}`), 60);
    }

    expect(await core.friendSuggestions(lan)).toHaveLength(SUGGESTION_LIMIT);
  });
});

describe("Friend Requests sent", () => {
  it("lists the requests a Learner sent, newest first, with who they went to", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "  Minh  ");
    const blank = await learner("an@example.com");
    const other = await learner("hoa@example.com", "Hoa");
    await core.sendFriendRequest(lan, minh);
    clock.set(new Date("2026-12-02T08:00:00Z"));
    await core.sendFriendRequest(lan, blank);
    await core.sendFriendRequest(other, lan);

    expect(await core.outgoingFriendRequests(lan)).toEqual([
      {
        learnerId: blank,
        name: "Người học Flumii",
        image: null,
        sentAt: new Date("2026-12-02T08:00:00Z"),
        lastActiveAt: new Date("2026-12-01T08:00:00Z"),
      },
      {
        learnerId: minh,
        name: "Minh",
        image: null,
        sentAt: new Date("2026-12-01T08:00:00Z"),
        lastActiveAt: new Date("2026-12-01T08:00:00Z"),
      },
    ]);
    expect(await core.outgoingFriendRequests(other)).toHaveLength(1);
  });

  it("drops a request once it is withdrawn or answered", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const hoa = await learner("hoa@example.com", "Hoa");
    await core.sendFriendRequest(lan, minh);
    await core.sendFriendRequest(lan, hoa);

    await core.withdrawFriendRequest(lan, minh);
    await core.acceptFriendRequest(hoa, lan);

    expect(await core.outgoingFriendRequests(lan)).toEqual([]);
  });
});

describe("Friend list", () => {
  it("shows each friend's Streak and whether they studied today", async () => {
    const test = await createTestCore({ now: new Date("2026-09-01T01:00:00Z") });
    const terms = Array.from({ length: 12 }, (_, i) => `w${i + 1}`);
    await test.importDecks(deckFile("w", terms));
    const lan = (await test.core.ensureLearner(await test.signUp("lan@example.com", "Lan"))).id;
    const minh = (await test.core.ensureLearner(await test.signUp("minh@example.com", "Minh"))).id;
    await test.core.sendFriendRequest(lan, minh);
    await test.core.acceptFriendRequest(minh, lan);
    const { words } = (await test.core.learnSession(minh, "w"))!;
    for (const word of words.slice(0, 10)) {
      await test.core.markWordKnown(minh, word.id);
    }

    // Long after, all 10 Cards are due; rating them makes today a Studied Day.
    test.clock.set(new Date("2026-11-30T01:00:00Z"));
    for (let i = 0; i < 10; i++) {
      const { next } = await test.core.dailyReview(minh);
      await test.core.rate(minh, next!.wordId, "good");
    }

    expect((await test.core.friends(lan)).friends[0]).toMatchObject({
      learnerId: minh,
      streak: 1,
      studiedToday: true,
    });
    // The next day, yesterday still counts until today does.
    test.clock.set(new Date("2026-12-01T01:00:00Z"));
    expect((await test.core.friends(lan)).friends[0]).toMatchObject({
      streak: 1,
      studiedToday: false,
    });
  });

  it("filters by name, accents and letter case aside", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Trần Minh");
    const hoa = await learner("hoa@example.com", "Lê Hoà");
    // Not a friend: never in the list, whatever the name.
    await learner("hoa2@example.com", "Hoà Bình");
    for (const friend of [minh, hoa]) {
      await core.sendFriendRequest(lan, friend);
      await core.acceptFriendRequest(friend, lan);
    }

    const found = await core.friends(lan, { query: "  HOA " });
    expect(found.friends.map((f) => f.learnerId)).toEqual([hoa]);
    expect(found.total).toBe(1);
    expect((await core.friends(lan, { query: "tran" })).friends.map((f) => f.learnerId)).toEqual([
      minh,
    ]);
    expect((await core.friends(lan, { query: "xyz" })).total).toBe(0);
    expect((await core.friends(lan, { query: "  " })).total).toBe(2);
  });

  it("is empty for a Learner with no friends", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");

    expect(await core.friends(lan)).toEqual({
      friends: [],
      total: 0,
      page: 1,
      pageCount: 1,
    });
  });

  it("lists a Learner's friends, newest Friendship first, on either side", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const hoa = await learner("hoa@example.com", "Hoa");
    await core.sendFriendRequest(lan, minh);
    await core.sendFriendRequest(hoa, lan);
    await core.acceptFriendRequest(lan, hoa);
    clock.set(new Date("2026-12-03T08:00:00Z"));
    await core.acceptFriendRequest(minh, lan);

    expect(await core.friends(lan)).toEqual({
      friends: [
        {
          learnerId: minh,
          name: "Minh",
          image: null,
          since: new Date("2026-12-03T08:00:00Z"),
          streak: 0,
          studiedToday: false,
        },
        {
          learnerId: hoa,
          name: "Hoa",
          image: null,
          since: new Date("2026-12-01T08:00:00Z"),
          streak: 0,
          studiedToday: false,
        },
      ],
      total: 2,
      page: 1,
      pageCount: 1,
    });
    expect((await core.friends(minh)).friends.map((f) => f.learnerId)).toEqual([lan]);
  });

  it("comes 20 friends a page", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const ids: string[] = [];
    for (let i = 0; i < 23; i++) {
      const friend = await learner(`f${i}@example.com`, `Bạn ${i}`);
      ids.push(friend);
      clock.set(new Date(Date.UTC(2026, 11, 1, 8, i)));
      await core.sendFriendRequest(friend, lan);
      await core.acceptFriendRequest(lan, friend);
    }
    const newestFirst = ids.toReversed();

    const first = await core.friends(lan);
    expect(first.friends.map((f) => f.learnerId)).toEqual(newestFirst.slice(0, 20));
    expect(first).toMatchObject({ total: 23, page: 1, pageCount: 2 });

    const second = await core.friends(lan, { page: 2 });
    expect(second.friends.map((f) => f.learnerId)).toEqual(newestFirst.slice(20));
    expect(second).toMatchObject({ total: 23, page: 2, pageCount: 2 });
  });

  it("gives the last page for a page past the end", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(minh, lan);
    await core.acceptFriendRequest(lan, minh);

    expect(await core.friends(lan, { page: 9 })).toMatchObject({ page: 1, total: 1 });
    expect(await core.friends(lan, { page: 0 })).toMatchObject({ page: 1, total: 1 });
  });
});

describe("Searching Learners by name", () => {
  it("matches part of a name, ignoring Vietnamese accents and letter case", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const tai = await learner("tai@example.com", "Trịnh Đình Tài");
    await learner("minh@example.com", "Minh");

    expect(await core.searchLearners(lan, "TAI")).toEqual({
      learners: [{ learnerId: tai, name: "Trịnh Đình Tài", image: null, status: "none" }],
      hasMore: false,
    });
    for (const query of ["dinh", "ĐÌNH", "Đình".normalize("NFD")]) {
      expect((await core.searchLearners(lan, query)).learners.map((l) => l.learnerId)).toEqual([
        tai,
      ]);
    }
  });

  it("ranks names that start with the query first, then friends, then by name", async () => {
    const { core, learner } = await setUp();
    const me = await learner("me@example.com", "Tôi");
    const lan = await learner("lan@example.com", "Lan");
    const vanAn = await learner("van@example.com", "Văn An");
    const baoAn = await learner("bao@example.com", "Bảo An");
    const anhThu = await learner("thu@example.com", "Anh Thư");
    const anHoa = await learner("hoa@example.com", "Ân Hoà");
    for (const friend of [baoAn, anHoa]) {
      await core.sendFriendRequest(friend, me);
      await core.acceptFriendRequest(me, friend);
    }

    const { learners } = await core.searchLearners(me, "an");

    expect(learners.map((l) => l.name)).toEqual([
      "Ân Hoà",
      "Anh Thư",
      "Bảo An",
      "Lan",
      "Văn An",
    ]);
    expect(learners.map((l) => l.learnerId)).toEqual([anHoa, anhThu, baoAn, lan, vanAn]);
    expect(learners.map((l) => l.status)).toEqual(["friends", "none", "friends", "none", "none"]);
  });

  it("gives at most 20 Learners, and says when more match", async () => {
    const { core, learner } = await setUp();
    const me = await learner("me@example.com", "Tôi");
    for (let i = 0; i < 20; i++) await learner(`h${i}@example.com`, `Hoa ${String(i).padStart(2, "0")}`);

    expect(await core.searchLearners(me, "hoa")).toMatchObject({ hasMore: false });
    expect((await core.searchLearners(me, "hoa")).learners).toHaveLength(20);

    await learner("h20@example.com", "Hoa 20");
    const more = await core.searchLearners(me, "hoa");
    expect(more.hasMore).toBe(true);
    expect(more.learners.map((l) => l.name)).toEqual(
      Array.from({ length: 20 }, (_, i) => `Hoa ${String(i).padStart(2, "0")}`),
    );
  });

  it("leaves out the searcher, Learners without a name, and email", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan Anh");
    await learner("lan.blank@example.com", "   ");
    const other = await learner("other@example.com", "Ngọc Lan");

    expect((await core.searchLearners(lan, "lan")).learners.map((l) => l.learnerId)).toEqual([
      other,
    ]);
    expect((await core.searchLearners(lan, "example")).learners).toEqual([]);
  });

  it("finds nobody until the query has 2 characters, spaces aside", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const tai = await learner("tai@example.com", "Tài");

    expect(await core.searchLearners(lan, " t ")).toEqual({ learners: [], hasMore: false });
    expect(await core.searchLearners(lan, "")).toEqual({ learners: [], hasMore: false });
    expect(isSearchable(" t ")).toBe(false);
    expect(isSearchable("à".normalize("NFD"))).toBe(false);
    expect(isSearchable(" ta ")).toBe(true);
    expect((await core.searchLearners(lan, " ta ")).learners.map((l) => l.learnerId)).toEqual([
      tai,
    ]);
  });
});

describe("Relationship Status of many Learners", () => {
  it("gives each Learner's status as one Learner sees it", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const friend = await learner("ban@example.com", "Bạn");
    const invited = await learner("moi@example.com", "Mời");
    const inviting = await learner("cho@example.com", "Chờ");
    const stranger = await learner("la@example.com", "Lạ");
    await core.sendFriendRequest(lan, friend);
    await core.acceptFriendRequest(friend, lan);
    await core.sendFriendRequest(lan, invited);
    await core.sendFriendRequest(inviting, lan);
    // Requests between others say nothing about Lan.
    await core.sendFriendRequest(stranger, invited);

    const statuses = await core.relationshipStatuses(lan, [
      friend,
      invited,
      inviting,
      stranger,
    ]);

    expect(Object.fromEntries(statuses)).toEqual({
      [friend]: "friends",
      [invited]: "sent",
      [inviting]: "received",
      [stranger]: "none",
    });
    expect((await core.relationshipStatuses(lan, [])).size).toBe(0);
  });
});
