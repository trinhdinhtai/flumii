import { describe, expect, it } from "vitest";
import { createTestCore, deckFile } from "./testing";

// Learners default to Asia/Ho_Chi_Minh (UTC+7).
const morning = new Date("2026-12-15T01:00:00Z"); // 08:00 in Hà Nội

function after(test: { clock: { now(): Date; set(d: Date): void } }, seconds: number) {
  test.clock.set(new Date(test.clock.now().getTime() + seconds * 1000));
}

async function setup() {
  const test = await createTestCore({ now: morning });
  const lan = await test.core.ensureLearner(await test.signUp("lan@example.com", "Lan"));
  const minh = await test.core.ensureLearner(await test.signUp("minh@example.com", "Minh"));
  const studySeconds = async () => (await test.core.profile(minh.id, lan.id))!.studySeconds;
  return { test, lan, minh, studySeconds };
}

describe("Study Time", () => {
  it("is 0 and Last Active is the day they joined for a Learner who never studied", async () => {
    const { test, lan, minh } = await setup();

    expect(await test.core.profile(minh.id, lan.id)).toMatchObject({
      studySeconds: 0,
      lastActiveAt: morning,
    });
  });

  it("adds up the seconds study screens report", async () => {
    const { test, lan, studySeconds } = await setup();

    await test.core.recordStudyTime(lan.id, 30);
    after(test, 31);
    await test.core.recordStudyTime(lan.id, 30);
    after(test, 40);
    await test.core.recordStudyTime(lan.id, 12);

    expect(await studySeconds()).toBe(72);
  });

  it("adds up across days", async () => {
    const { test, lan, studySeconds } = await setup();

    await test.core.recordStudyTime(lan.id, 30);
    after(test, 24 * 60 * 60);
    await test.core.recordStudyTime(lan.id, 45);

    expect(await studySeconds()).toBe(75);
  });

  it("never takes more than 60 seconds from one report", async () => {
    const { test, lan, studySeconds } = await setup();

    await test.core.recordStudyTime(lan.id, 3600);

    expect(await studySeconds()).toBe(60);
  });

  it("never takes more than the real time since the report before", async () => {
    const { test, lan, studySeconds } = await setup();

    await test.core.recordStudyTime(lan.id, 30);
    after(test, 10);
    await test.core.recordStudyTime(lan.id, 30);
    await test.core.recordStudyTime(lan.id, 30);

    expect(await studySeconds()).toBe(40);
  });

  it("ignores reports of no time, negative time or not a number", async () => {
    const { test, lan } = await setup();

    await test.core.recordStudyTime(lan.id, 0);
    await test.core.recordStudyTime(lan.id, -20);
    await test.core.recordStudyTime(lan.id, Number.NaN);
    await test.core.recordStudyTime(lan.id, Number.POSITIVE_INFINITY);

    expect(await test.core.profile(lan.id, lan.id)).toMatchObject({
      studySeconds: 0,
      lastActiveAt: morning,
    });
  });
});

describe("Last Active", () => {
  it("is when the Learner last had Study Time recorded", async () => {
    const { test, lan, minh } = await setup();
    await test.core.recordStudyTime(lan.id, 20);
    after(test, 3600);
    await test.core.recordStudyTime(lan.id, 20);

    expect(await test.core.profile(minh.id, lan.id)).toMatchObject({
      lastActiveAt: new Date("2026-12-15T02:00:00Z"),
    });
  });

  it("is when the Learner last earned lá, if that came later", async () => {
    const { test, lan, minh } = await setup();
    await test.core.recordStudyTime(lan.id, 20);
    await test.importDecks(deckFile("w", ["w1"]));
    const { words } = (await test.core.learnSession(lan.id, "w"))!;
    after(test, 600);
    await test.core.finishLesson(lan.id, [{ wordId: words[0].id, missed: false }]);

    expect(await test.core.profile(minh.id, lan.id)).toMatchObject({
      lastActiveAt: new Date("2026-12-15T01:10:00Z"),
    });
  });
});
