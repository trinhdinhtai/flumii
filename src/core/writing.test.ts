import { describe, expect, it } from "vitest";
import {
  MAX_WRITING_LENGTH,
  WritingTooLongError,
  WritingPromptHasWritingsError,
  WritingPromptNotFoundError,
  type WritingPromptInput } from ".";
import { createTestCore } from "./testing";

const now = new Date("2026-12-17T08:00:00Z");

const anEmail: WritingPromptInput = {
  level: "A2",
  type: "toeic-writing",
  topic: "du-lich",
  english: "Write an email to a friend about your last weekend.",
  vietnamese: "Viết email cho một người bạn kể về cuối tuần vừa rồi của bạn.",
  minWords: 50,
  maxWords: 80,
  ideas: ["Bạn đã đi đâu?", "Bạn đã làm gì?"],
  usefulWords: ["weekend", "visit"],
};

/** A test core with a signed-in Operator and the Learner Lan. */
async function withLearner() {
  const test = await createTestCore({ now });
  const operator = await test.signInOperator();
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  /** A Writing Prompt the Operator wrote and published. */
  async function publish(input: Partial<WritingPromptInput> = {}) {
    const id = await operator.createWritingPrompt({ ...anEmail, ...input });
    await operator.publishWritingPrompt(id);
    return id;
  }
  return { ...test, operator, learnerId: learner.id, publish };
}

describe("Writing Prompts to write", () => {
  it("are only the published ones, by level, oldest first", async () => {
    const { core, operator, learnerId, publish } = await withLearner();
    const b1 = await publish({ level: "B1", english: "Describe your hometown." });
    const a2 = await publish();
    await operator.createWritingPrompt({ ...anEmail, english: "A draft." });
    const hidden = await publish({ english: "A hidden one." });
    await operator.hideWritingPrompt(hidden);

    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([
      {
        id: a2,
        level: "A2",
        type: "toeic-writing",
        topic: "du-lich",
        english: anEmail.english,
        vietnamese: anEmail.vietnamese,
        minWords: 50,
        maxWords: 80,
        status: "not-started",
        words: 0,
        savedAt: null,
      },
      expect.objectContaining({ id: b1, level: "B1" }),
    ]);
  });

  it("are filtered by level and Writing Type", async () => {
    const { core, learnerId, publish } = await withLearner();
    const a2Email = await publish();
    const a2Sentence = await publish({ type: "dich-cau" });
    const b1Email = await publish({ level: "B1" });

    const ids = async (filter: Parameters<typeof core.writingPromptsToWrite>[1]) =>
      (await core.writingPromptsToWrite(learnerId, filter)).map((prompt) => prompt.id);

    expect(await ids({ level: "A2" })).toEqual([a2Email, a2Sentence]);
    expect(await ids({ type: "toeic-writing" })).toEqual([a2Email, b1Email]);
    expect(await ids({ level: "A2", type: "dich-cau" })).toEqual([a2Sentence]);
    expect(await ids({ level: "C1" })).toEqual([]);
  });
});

describe("Writing to a Writing Prompt", () => {
  it("shows the whole prompt and an empty Writing before the Learner writes", async () => {
    const { core, learnerId, publish } = await withLearner();
    const id = await publish();

    expect(await core.openWritingPrompt(learnerId, id)).toEqual({
      id,
      level: "A2",
      type: "toeic-writing",
      topic: "du-lich",
      english: anEmail.english,
      vietnamese: anEmail.vietnamese,
      minWords: 50,
      maxWords: 80,
      ideas: ["Bạn đã đi đâu?", "Bạn đã làm gì?"],
      usefulWords: ["weekend", "visit"],
      draft: "",
    });
  });

  it("keeps the Writing in progress, so the Learner finds it again later", async () => {
    const { core, clock, learnerId, publish } = await withLearner();
    const id = await publish();

    await core.saveWritingDraft(learnerId, id, "Dear Tom,\nLast weekend I");
    clock.set(new Date("2026-12-18T08:00:00Z"));
    await core.saveWritingDraft(learnerId, id, "Dear Tom,\nLast weekend I went to Da Lat.");

    expect((await core.openWritingPrompt(learnerId, id))?.draft).toBe(
      "Dear Tom,\nLast weekend I went to Da Lat.",
    );
    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([
      expect.objectContaining({ id, status: "writing" }),
    ]);
  });

  it("tells when each Writing in progress was last saved", async () => {
    const { core, clock, learnerId, publish } = await withLearner();
    const first = await publish();
    const second = await publish({ english: "Write about your home." });
    clock.set(new Date("2026-03-01T08:00:00Z"));
    await core.saveWritingDraft(learnerId, second, "My home");
    clock.set(new Date("2026-03-02T08:00:00Z"));
    await core.saveWritingDraft(learnerId, first, "Dear Tom,");

    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([
      expect.objectContaining({ id: first, savedAt: new Date("2026-03-02T08:00:00Z") }),
      expect.objectContaining({ id: second, savedAt: new Date("2026-03-01T08:00:00Z") }),
    ]);
  });

  it("tells how many words the Writing in progress has, and none before the Learner writes", async () => {
    const { core, learnerId, publish } = await withLearner();
    const written = await publish();
    const unwritten = await publish({ english: "Nobody wrote this." });

    await core.saveWritingDraft(learnerId, written, "Dear Tom, last weekend I went - to Da Lat.");

    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([
      expect.objectContaining({ id: written, status: "writing", words: 9 }),
      expect.objectContaining({ id: unwritten, status: "not-started", words: 0 }),
    ]);
  });

  it("starts no Writing for a draft of nothing but spaces", async () => {
    const { core, learnerId, publish } = await withLearner();
    const id = await publish();

    await core.saveWritingDraft(learnerId, id, "  \n ");

    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([
      expect.objectContaining({ id, status: "not-started" }),
    ]);
  });

  it("keeps an emptied Writing in progress", async () => {
    const { core, learnerId, publish } = await withLearner();
    const id = await publish();

    await core.saveWritingDraft(learnerId, id, "Dear Tom,");
    await core.saveWritingDraft(learnerId, id, "");

    expect((await core.openWritingPrompt(learnerId, id))?.draft).toBe("");
    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([
      expect.objectContaining({ id, status: "writing" }),
    ]);
  });
});

describe("A Writing in progress", () => {
  it("is not kept when longer than MAX_WRITING_LENGTH characters", async () => {
    const { core, learnerId, publish } = await withLearner();
    const id = await publish();
    await core.saveWritingDraft(learnerId, id, "Dear Tom,");

    await expect(
      core.saveWritingDraft(learnerId, id, "a".repeat(MAX_WRITING_LENGTH + 1)),
    ).rejects.toThrow(WritingTooLongError);
    await core.saveWritingDraft(learnerId, id, "a".repeat(MAX_WRITING_LENGTH));

    expect((await core.openWritingPrompt(learnerId, id))?.draft).toHaveLength(MAX_WRITING_LENGTH);
  });
});

describe("A Writing Prompt not published", () => {
  it("cannot be opened or written to", async () => {
    const { core, operator, learnerId } = await withLearner();
    const draft = await operator.createWritingPrompt(anEmail);

    expect(await core.openWritingPrompt(learnerId, draft)).toBeNull();
    await expect(core.saveWritingDraft(learnerId, draft, "Dear Tom,")).rejects.toThrow(
      WritingPromptNotFoundError,
    );
    expect(await core.openWritingPrompt(learnerId, crypto.randomUUID())).toBeNull();
  });

  it("once hidden, still opens with the Writing in progress the Learner had for it", async () => {
    const { core, operator, learnerId, publish } = await withLearner();
    const id = await publish();
    await core.saveWritingDraft(learnerId, id, "Dear Tom,");
    await operator.hideWritingPrompt(id);

    await core.saveWritingDraft(learnerId, id, "Dear Tom, how are you?");

    expect(await core.writingPromptsToWrite(learnerId, {})).toEqual([]);
    expect((await core.openWritingPrompt(learnerId, id))?.draft).toBe("Dear Tom, how are you?");
  });
});

describe("A Learner's Writing", () => {
  it("is not seen by another Learner", async () => {
    const { core, signUp, learnerId, publish } = await withLearner();
    const id = await publish();
    await core.saveWritingDraft(learnerId, id, "Dear Tom,");
    const minh = await core.ensureLearner(await signUp("minh@example.com"));

    expect((await core.openWritingPrompt(minh.id, id))?.draft).toBe("");
    expect(await core.writingPromptsToWrite(minh.id, {})).toEqual([
      expect.objectContaining({ id, status: "not-started" }),
    ]);

    await core.saveWritingDraft(minh.id, id, "Hi Tom!");
    expect((await core.openWritingPrompt(learnerId, id))?.draft).toBe("Dear Tom,");
  });

  it("keeps its Writing Prompt from being deleted", async () => {
    const { core, operator, learnerId, publish } = await withLearner();
    const id = await publish();
    const unwritten = await publish({ english: "Nobody wrote this." });
    await core.saveWritingDraft(learnerId, id, "Dear Tom,");

    await expect(operator.deleteWritingPrompt(id)).rejects.toThrow(WritingPromptHasWritingsError);
    expect(await operator.getWritingPrompt(id)).not.toBeNull();

    await operator.deleteWritingPrompt(unwritten);
    expect(await operator.getWritingPrompt(unwritten)).toBeNull();
  });
});

describe("Dịch câu sentences of a topic", () => {
  it("are the published Dịch câu prompts of a topic, by level, without their English", async () => {
    const { core, operator, learnerId, publish } = await withLearner();
    const sentence = { type: "dich-cau", topic: "du-lich", minWords: 5, maxWords: 12, ideas: [], usefulWords: [] } as const;
    const b1 = await publish({ ...sentence, level: "B1", english: "The flight was delayed.", vietnamese: "Chuyến bay bị hoãn." });
    const a2 = await publish({ ...sentence, english: "We booked a hotel.", vietnamese: "Chúng tôi đã đặt khách sạn." });
    await publish({ ...sentence, topic: "am-thuc", english: "I like pho.", vietnamese: "Tôi thích phở." });
    await publish({ type: "toeic-writing", topic: "du-lich" });
    await operator.createWritingPrompt({ ...anEmail, ...sentence, english: "A draft.", vietnamese: "Nháp." });
    await core.saveWritingDraft(learnerId, a2, "We booked a hotel");

    expect(await core.writingSentences(learnerId, { topic: "du-lich" })).toEqual([
      {
        id: a2,
        level: "A2",
        topic: "du-lich",
        vietnamese: "Chúng tôi đã đặt khách sạn.",
        minWords: 5,
        maxWords: 12,
        ideas: [],
        usefulWords: [],
        draft: "We booked a hotel",
      },
      expect.objectContaining({ id: b1, vietnamese: "Chuyến bay bị hoãn.", draft: "" }),
    ]);
    expect(JSON.stringify(await core.writingSentences(learnerId, { topic: "du-lich" }))).not.toContain(
      "booked a hotel.",
    );
  });

  it("are filtered by level, and show only the Learner's own Writings", async () => {
    const { core, signUp, learnerId, publish } = await withLearner();
    const sentence = { type: "dich-cau", topic: "du-lich" } as const;
    const a2 = await publish(sentence);
    await publish({ ...sentence, level: "B1" });
    await core.saveWritingDraft(learnerId, a2, "Dear Tom,");
    const minh = await core.ensureLearner(await signUp("minh@example.com"));

    expect(await core.writingSentences(minh.id, { topic: "du-lich", level: "A2" })).toEqual([
      expect.objectContaining({ id: a2, draft: "" }),
    ]);
  });
});

describe("Random Dịch câu sentences", () => {
  it("are published Dịch câu prompts of any topic, those not yet written first", async () => {
    const { core, operator, learnerId, publish } = await withLearner();
    const sentence = { type: "dich-cau", topic: "du-lich", minWords: 5, maxWords: 12, ideas: [], usefulWords: [] } as const;
    const written = await publish({ ...sentence, english: "We booked a hotel." });
    const travel = await publish({ ...sentence, english: "The flight was late." });
    const food = await publish({ ...sentence, topic: "am-thuc", english: "I like pho." });
    await publish({ type: "toeic-writing", topic: "du-lich" });
    await operator.createWritingPrompt({ ...anEmail, ...sentence, english: "A draft." });
    await core.saveWritingDraft(learnerId, written, "We booked a hotel");

    const some = await core.randomWritingSentences(learnerId, { count: 2 });
    expect(some.map((s) => s.id).sort()).toEqual([travel, food].sort());

    const all = await core.randomWritingSentences(learnerId, { count: 10 });
    expect(all).toHaveLength(3);
    expect(all[2]).toEqual(expect.objectContaining({ id: written, draft: "We booked a hotel" }));
    expect(JSON.stringify(all)).not.toContain("booked a hotel.");
  });

  it("are filtered by level", async () => {
    const { core, learnerId, publish } = await withLearner();
    const a2 = await publish({ type: "dich-cau", topic: "du-lich" });
    await publish({ type: "dich-cau", topic: "am-thuc", level: "B1" });

    expect(await core.randomWritingSentences(learnerId, { count: 10, level: "A2" })).toEqual([
      expect.objectContaining({ id: a2 }),
    ]);
  });
});
