import { describe, expect, it } from "vitest";
import { createTestCore } from "./testing";

const START = new Date("2026-12-01T08:00:00Z");

async function setUp() {
  const test = await createTestCore({ now: START });
  const learner = async (email: string, name = "") =>
    (await test.core.ensureLearner(await test.signUp(email, name))).id;
  return { ...test, learner };
}

describe("Notification of a new Friend Request", () => {
  it("tells the recipient who invited them", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");

    await core.sendFriendRequest(lan, minh);

    expect(await core.notifications(minh)).toEqual([
      {
        id: expect.any(String),
        type: "friend_request",
        learner: { learnerId: lan, name: "Lan", image: null },
        createdAt: START,
        read: false,
      },
    ]);
    expect(await core.notifications(lan)).toEqual([]);
  });

  it.each([
    ["accepted", "acceptFriendRequest"],
    ["declined", "declineFriendRequest"],
  ] as const)("is gone once the Friend Request is %s", async (_, answer) => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core[answer](minh, lan);

    expect(await core.notifications(minh)).toEqual([]);
  });

  it("is gone once the sender withdraws the Friend Request", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.withdrawFriendRequest(lan, minh);

    expect(await core.notifications(minh)).toEqual([]);
  });
});

describe("Notification of an accepted Friend Request", () => {
  it("tells the sender who accepted", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "  ");
    await core.sendFriendRequest(lan, minh);
    const acceptedAt = new Date("2026-12-02T09:00:00Z");
    clock.set(acceptedAt);

    await core.acceptFriendRequest(minh, lan);

    expect(await core.notifications(lan)).toEqual([
      {
        id: expect.any(String),
        type: "friend_request_accepted",
        learner: { learnerId: minh, name: "Người học Flumii", image: null },
        createdAt: acceptedAt,
        read: false,
      },
    ]);
    expect(await core.notifications(minh)).toEqual([]);
  });

  it("tells the first sender when the other invites them back", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.sendFriendRequest(minh, lan);

    expect((await core.notifications(lan)).map((n) => n.type)).toEqual([
      "friend_request_accepted",
    ]);
    expect(await core.notifications(minh)).toEqual([]);
  });

  it("is not sent when a Friend Request is declined", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    await core.declineFriendRequest(minh, lan);

    expect(await core.notifications(lan)).toEqual([]);
  });
});

describe("Unread Notifications", () => {
  it("count until the Learner marks them read", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const ha = await learner("ha@example.com", "Hà");
    await core.sendFriendRequest(lan, minh);
    await core.sendFriendRequest(ha, minh);
    expect(await core.unreadNotificationCount(minh)).toBe(2);

    clock.set(new Date("2026-12-01T09:00:00Z"));
    await core.markNotificationsRead(minh);

    expect(await core.unreadNotificationCount(minh)).toBe(0);
    expect((await core.notifications(minh)).map((n) => n.read)).toEqual([true, true]);
  });

  it("leave a later Notification unread", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const ha = await learner("ha@example.com", "Hà");
    await core.sendFriendRequest(lan, minh);
    await core.markNotificationsRead(minh);

    await core.sendFriendRequest(ha, minh);

    expect(await core.unreadNotificationCount(minh)).toBe(1);
  });

  it("are each Learner's own", async () => {
    const { core, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const ha = await learner("ha@example.com", "Hà");
    await core.sendFriendRequest(lan, minh);
    await core.sendFriendRequest(lan, ha);

    await core.markNotificationsRead(minh);

    expect(await core.unreadNotificationCount(ha)).toBe(1);
  });
});

describe("The Notification list", () => {
  it("holds the 30 newest, newest first", async () => {
    const { core, clock, learner } = await setUp();
    const minh = await learner("minh@example.com", "Minh");
    for (let i = 1; i <= 32; i++) {
      clock.set(new Date(START.getTime() + i * 60_000));
      await core.sendFriendRequest(await learner(`l${i}@example.com`, `Learner ${i}`), minh);
    }

    const list = await core.notifications(minh);

    expect(list).toHaveLength(30);
    expect(list[0].learner?.name).toBe("Learner 32");
    expect(list[29].learner?.name).toBe("Learner 3");
    expect(await core.unreadNotificationCount(minh)).toBe(32);
  });
});

describe("A Notification older than 90 days", () => {
  it("is gone from the list and the unread count", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    const ha = await learner("ha@example.com", "Hà");
    await core.sendFriendRequest(lan, minh);
    clock.set(new Date("2027-02-01T08:00:00Z"));
    await core.sendFriendRequest(ha, minh);

    clock.set(new Date("2027-03-01T08:00:01Z"));

    expect(await core.unreadNotificationCount(minh)).toBe(1);
    expect((await core.notifications(minh)).map((n) => n.learner?.name)).toEqual(["Hà"]);
  });

  it("stays until the 90 days are up", async () => {
    const { core, clock, learner } = await setUp();
    const lan = await learner("lan@example.com", "Lan");
    const minh = await learner("minh@example.com", "Minh");
    await core.sendFriendRequest(lan, minh);

    clock.set(new Date("2027-03-01T08:00:00Z"));

    expect(await core.unreadNotificationCount(minh)).toBe(1);
  });
});
