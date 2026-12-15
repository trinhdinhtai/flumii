import { describe, expect, it } from "vitest";
import { SentenceDoneError } from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Translation preferences", () => {
  it("start at Anh → Việt and A2 for a new Learner", async () => {
    const { core, learnerId } = await withLearner();

    expect(await core.translationPreferences(learnerId)).toEqual({
      direction: "en-vi",
      level: "A2",
    });
  });

  it("remember the Learner's last direction and level", async () => {
    const { core, learnerId } = await withLearner();

    await core.setTranslationPreferences(learnerId, {
      direction: "vi-en",
      level: "B1",
    });

    expect(await core.translationPreferences(learnerId)).toEqual({
      direction: "vi-en",
      level: "B1",
    });
  });
});

describe("Translating a Sentence of a Passage", () => {
  it("is graded Đúng when it matches an answer, whatever its case, spaces and final punctuation", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "vi-en" },
      "  the MEETING   starts at nine!! ",
    );

    expect(result).toEqual({
      grade: "correct",
      attemptsLeft: 2,
      done: true,
      acceptedTranslations: ["The meeting starts at nine."],
      xp: 0,
    });
  });

  it("ignores any punctuation at the end, quotes and brackets too", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 1, direction: "vi-en" },
      "please be on time\")",
    );

    expect(result.grade).toBe("correct");
  });

  it("is not graded when it matches no answer, and hides the answers while tries are left", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "vi-en" },
      "The meeting begins at nine.",
    );

    expect(result).toEqual({
      grade: null,
      attemptsLeft: 2,
      done: false,
      acceptedTranslations: [],
      xp: 0,
    });
  });

  it("is only compared with answers in its own direction", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "en-vi" },
      "The meeting starts at nine.",
    );

    expect(result.grade).toBeNull();
  });

  it("is only compared with answers of its own Sentence", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const result = await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "vi-en" },
      "Please be on time.",
    );

    expect(result.grade).toBeNull();
  });

  it("gets 3 tries, then shows the answers and takes no more", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const sentence = { passageId, position: 1, direction: "en-vi" } as const;

    await core.submitTranslation(learnerId, sentence, "Đến đúng giờ.");
    await core.submitTranslation(learnerId, sentence, "Hãy đến đúng giờ.");
    const last = await core.submitTranslation(learnerId, sentence, "Xin đến đúng giờ.");

    expect(last).toEqual({
      grade: null,
      attemptsLeft: 0,
      done: true,
      acceptedTranslations: ["Vui lòng đến đúng giờ!"],
      xp: 0,
    });
    await expect(
      core.submitTranslation(learnerId, sentence, "Vui lòng đến đúng giờ!"),
    ).rejects.toThrow(SentenceDoneError);
  });

  it("takes no more tries once graded Đúng", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const sentence = { passageId, position: 0, direction: "en-vi" } as const;

    await core.submitTranslation(learnerId, sentence, "Cuộc họp bắt đầu lúc chín giờ.");

    await expect(
      core.submitTranslation(learnerId, sentence, "Cuộc họp bắt đầu lúc chín giờ."),
    ).rejects.toThrow(SentenceDoneError);
  });

  it("is refused for a Passage that is not published", async () => {
    const { core, operator, learnerId, topicId } = await withPassage();
    const draftId = await operator.createPassage({
      level: "A2",
      length: "short",
      topicId,
      english: "Hello.",
      vietnamese: "Xin chào.",
    });

    await expect(
      core.submitTranslation(
        learnerId,
        { passageId: draftId, position: 0, direction: "en-vi" },
        "Xin chào.",
      ),
    ).rejects.toThrow(`No published Sentence 0 in Passage "${draftId}"`);
  });
});

describe("Practising a Passage", () => {
  it("starts at its first Sentence, shown in the language translated from", async () => {
    const { core, learnerId, passageId } = await withPassage();

    const practice = await core.passagePractice(learnerId, passageId, "vi-en");

    expect(practice).toMatchObject({
      sentenceCount: 3,
      done: [],
      current: {
        position: 0,
        text: "Cuộc họp bắt đầu lúc chín giờ.",
        attemptsLeft: 3,
        attempts: [],
      },
      finished: false,
    });
  });

  it("resumes at the first Sentence not done, with the done ones and their answers above", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const at = (position: number) => ({ passageId, position, direction: "en-vi" as const });
    await core.submitTranslation(learnerId, at(0), "cuộc họp bắt đầu lúc chín giờ");
    await core.submitTranslation(learnerId, at(1), "Đến đúng giờ nhé.");

    const practice = await core.passagePractice(learnerId, passageId, "en-vi");

    expect(practice).toMatchObject({
      done: [
        {
          position: 0,
          text: "The meeting starts at nine.",
          attempts: ["cuộc họp bắt đầu lúc chín giờ"],
          correct: true,
          acceptedTranslations: ["Cuộc họp bắt đầu lúc chín giờ."],
        },
      ],
      current: {
        position: 1,
        text: "Please be on time!",
        attemptsLeft: 2,
        attempts: ["Đến đúng giờ nhé."],
      },
      finished: false,
    });
  });

  it("is finished once every Sentence is graded Đúng or out of tries", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const at = (position: number) => ({ passageId, position, direction: "en-vi" as const });
    await core.submitTranslation(learnerId, at(0), "Cuộc họp bắt đầu lúc chín giờ.");
    for (const text of ["Một", "Hai", "Ba"]) {
      await core.submitTranslation(learnerId, at(1), text);
    }
    await core.submitTranslation(learnerId, at(2), "Mang theo ghi chú.");

    const practice = await core.passagePractice(learnerId, passageId, "en-vi");

    expect(practice).toMatchObject({ current: null, finished: true });
    expect(practice?.done.map((s) => s.correct)).toEqual([true, false, true]);
  });

  it("keeps progress separate for each direction", async () => {
    const { core, learnerId, passageId } = await withPassage();
    await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "en-vi" },
      "Cuộc họp bắt đầu lúc chín giờ.",
    );

    const practice = await core.passagePractice(learnerId, passageId, "vi-en");

    expect(practice).toMatchObject({ done: [], current: { position: 0 } });
  });

  it("starts over from the first Sentence when the Learner redoes it", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const first = { passageId, position: 0, direction: "en-vi" } as const;
    await core.submitTranslation(learnerId, first, "Cuộc họp bắt đầu lúc chín giờ.");

    await core.redoPassage(learnerId, passageId, "en-vi");

    expect(await core.passagePractice(learnerId, passageId, "en-vi")).toMatchObject({
      done: [],
      current: { position: 0, attemptsLeft: 3, attempts: [] },
    });
    expect(
      await core.submitTranslation(learnerId, first, "Cuộc họp bắt đầu lúc chín giờ."),
    ).toMatchObject({ grade: "correct", attemptsLeft: 2 });
  });

  it("is not offered for a Passage that is not published", async () => {
    const { core, operator, learnerId, topicId } = await withPassage();
    const draftId = await operator.createPassage({
      level: "A2",
      length: "short",
      topicId,
      english: "Hello.",
      vietnamese: "Xin chào.",
    });

    expect(await core.passagePractice(learnerId, draftId, "en-vi")).toBeNull();
    await expect(core.redoPassage(learnerId, draftId, "en-vi")).rejects.toThrow();
  });
});

describe("Passages to translate", () => {
  it("are the published ones at the level, by Topic, with the Learner's progress in the direction", async () => {
    const { core, clock, operator, learnerId, passageId, topicId } = await withPassage();
    clock.set(new Date("2026-11-30T09:00:00Z"));
    const meetings = (await core.listTopics()).find((t) => t.name === "Họp hành")!;
    const passage = (level: "A2" | "B1", topic: string, english: string) =>
      operator.createPassage({
        level,
        length: "short",
        topicId: topic,
        english,
        vietnamese: "Một câu.",
      });
    await operator.publishPassage(await passage("B1", topicId, "At B1."));
    await operator.publishPassage(await passage("A2", meetings.id, "In meetings."));
    await passage("A2", topicId, "Still a draft.");
    await core.submitTranslation(
      learnerId,
      { passageId, position: 0, direction: "en-vi" },
      "Cuộc họp bắt đầu lúc chín giờ.",
    );

    const list = await core.passagesToTranslate(learnerId, {
      level: "A2",
      topicId,
      direction: "en-vi",
    });

    expect(list).toEqual([
      {
        id: passageId,
        level: "A2",
        length: "short",
        topic: { id: topicId, name: "Văn phòng" },
        firstSentence: "The meeting starts at nine.",
        sentenceCount: 3,
        doneCount: 1,
        finished: false,
      },
    ]);
    expect(
      await core.passagesToTranslate(learnerId, { level: "A2", direction: "vi-en" }),
    ).toEqual([
      expect.objectContaining({ firstSentence: "Một câu.", doneCount: 0 }),
      expect.objectContaining({ id: passageId, firstSentence: "Cuộc họp bắt đầu lúc chín giờ.", doneCount: 0 }),
    ]);
  });

  it("show a finished Passage as finished, and back at the start once redone", async () => {
    const { core, learnerId, passageId } = await withPassage();
    const answers = [
      "Cuộc họp bắt đầu lúc chín giờ.",
      "Vui lòng đến đúng giờ!",
      "Mang theo ghi chú.",
    ];
    for (const [position, text] of answers.entries()) {
      await core.submitTranslation(learnerId, { passageId, position, direction: "en-vi" }, text);
    }
    const filter = { level: "A2", direction: "en-vi" } as const;

    expect(await core.passagesToTranslate(learnerId, filter)).toMatchObject([
      { doneCount: 3, finished: true },
    ]);

    await core.redoPassage(learnerId, passageId, "en-vi");

    expect(await core.passagesToTranslate(learnerId, filter)).toMatchObject([
      { doneCount: 0, finished: false },
    ]);
  });
});

/**
 * A Learner and a published A2 Passage at the Topic "Văn phòng", with three
 * Sentences.
 */
async function withPassage() {
  const test = await withLearner();
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  const operator = await test.core.asOperator(userId);
  const topic = (await test.core.listTopics()).find((t) => t.name === "Văn phòng")!;
  const passageId = await operator.createPassage({
    level: "A2",
    length: "short",
    topicId: topic.id,
    english: "The meeting starts at nine.\nPlease be on time!\nBring your notes.",
    vietnamese:
      "Cuộc họp bắt đầu lúc chín giờ.\nVui lòng đến đúng giờ!\nMang theo ghi chú.",
  });
  await operator.publishPassage(passageId);
  return { ...test, operator, topicId: topic.id, passageId };
}

async function withLearner() {
  const test = await createTestCore({ now });
  const learner = await test.core.ensureLearner(
    await test.signUp("lan@example.com"),
  );
  return { ...test, learnerId: learner.id };
}
