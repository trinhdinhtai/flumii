import { describe, expect, it } from "vitest";
import {
  NotOperatorError,
  WRITING_TOPICS,
  WRITING_TYPES,
  WritingPromptInputError,
  type WritingPromptInput,
} from ".";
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

async function withOperator() {
  const { signInOperator } = await createTestCore({ now });
  return signInOperator();
}

describe("Writing a Writing Prompt", () => {
  it("has a fixed list of Writing Types with stable unaccented keys", () => {
    expect(WRITING_TYPES.map((type) => [type.key, type.name])).toEqual([
      ["dich-cau", "Dịch câu"],
      ["dich-doan", "Dịch đoạn"],
      ["toeic-writing", "TOEIC Writing"],
      ["ielts-writing", "IELTS Writing"],
    ]);
  });

  it("has a fixed list of topics with stable unaccented keys", () => {
    expect(WRITING_TOPICS.map((topic) => topic.name)).toEqual([
      "Du lịch",
      "Ẩm thực",
      "Văn phòng",
      "Nhà cửa",
      "Mua sắm",
      "Trường học",
      "Sức khoẻ",
      "Thời tiết",
      "Sở thích",
      "Công nghệ",
      "Giao thông",
      "Lễ hội",
      "Môi trường",
      "Cảm xúc",
    ]);
    expect(WRITING_TOPICS.every((topic) => /^[a-z]+(-[a-z]+)*$/.test(topic.key))).toBe(true);
  });

  it("is only for Operators", async () => {
    const { core, signUp } = await createTestCore({ now });
    const userId = await signUp("learner@example.com");
    await core.ensureLearner(userId);

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
  });

  it("creates a draft from what an Operator writes, tidied", async () => {
    const operator = await withOperator();

    const id = await operator.createWritingPrompt({
      ...anEmail,
      english: "  Write an email  to a friend.\r\n\r\n\r\nSay hello. ",
      ideas: [" Bạn đã đi   đâu? ", "", "  "],
      usefulWords: ["weekend", " "],
    });

    expect(await operator.getWritingPrompt(id)).toEqual({
      id,
      level: "A2",
      type: "toeic-writing",
      topic: "du-lich",
      english: "Write an email  to a friend.\n\nSay hello.",
      vietnamese: anEmail.vietnamese,
      minWords: 50,
      maxWords: 80,
      ideas: ["Bạn đã đi đâu?"],
      usefulWords: ["weekend"],
      state: "draft",
    });
  });

  it("needs ideas and useful words only when the Operator gives them", async () => {
    const operator = await withOperator();

    const id = await operator.createWritingPrompt({
      ...anEmail,
      level: "C1",
      type: "ielts-writing",
      ideas: [],
      usefulWords: [],
    });

    expect(await operator.getWritingPrompt(id)).toMatchObject({ ideas: [], usefulWords: [] });
  });

  it("refuses a word range whose low end is not above 0 or is above its high end", async () => {
    const operator = await withOperator();

    for (const [minWords, maxWords] of [
      [0, 50],
      [-5, 50],
      [80, 50],
      [1.5, 50],
    ]) {
      await expect(operator.createWritingPrompt({ ...anEmail, minWords, maxWords })).rejects.toMatchObject({
        problems: ["word-range"],
      });
    }
    await expect(operator.createWritingPrompt({ ...anEmail, minWords: 50, maxWords: 50 })).resolves.toBeTypeOf(
      "string",
    );
  });

  it("refuses a prompt with no English or no translation", async () => {
    const operator = await withOperator();

    const error = await operator
      .createWritingPrompt({ ...anEmail, english: "  ", vietnamese: "", minWords: 9, maxWords: 3 })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(WritingPromptInputError);
    expect((error as WritingPromptInputError).problems).toEqual([
      "blank-english",
      "blank-vietnamese",
      "word-range",
    ]);
    expect(await operator.listWritingPrompts({})).toEqual([]);
  });

  it("refuses a Writing Type or topic that is not on the list", async () => {
    const operator = await withOperator();

    await expect(
      operator.createWritingPrompt({ ...anEmail, type: "tho" as WritingPromptInput["type"] }),
    ).rejects.toThrow();
    await expect(
      operator.createWritingPrompt({ ...anEmail, topic: "the-thao" as WritingPromptInput["topic"] }),
    ).rejects.toThrow();
    expect(await operator.listWritingPrompts({})).toEqual([]);
  });

  it("changes every part of a prompt, whatever its state", async () => {
    const operator = await withOperator();
    const id = await operator.createWritingPrompt(anEmail);
    await operator.publishWritingPrompt(id);

    await operator.saveWritingPrompt(id, {
      level: "B1",
      type: "dich-doan",
      topic: "le-hoi",
      english: "Tell a story about a trip.",
      vietnamese: "Kể về một chuyến đi.",
      minWords: 100,
      maxWords: 150,
      ideas: ["Đi với ai?"],
      usefulWords: [],
    });

    expect(await operator.getWritingPrompt(id)).toEqual({
      id,
      level: "B1",
      type: "dich-doan",
      topic: "le-hoi",
      english: "Tell a story about a trip.",
      vietnamese: "Kể về một chuyến đi.",
      minWords: 100,
      maxWords: 150,
      ideas: ["Đi với ai?"],
      usefulWords: [],
      state: "published",
    });
  });

  it("keeps a prompt as it was when a change is refused", async () => {
    const operator = await withOperator();
    const id = await operator.createWritingPrompt(anEmail);

    await expect(operator.saveWritingPrompt(id, { ...anEmail, minWords: 90 })).rejects.toThrow(
      WritingPromptInputError,
    );

    expect(await operator.getWritingPrompt(id)).toMatchObject({ minWords: 50, maxWords: 80 });
  });

  it("publishes, hides and publishes a prompt again", async () => {
    const operator = await withOperator();
    const id = await operator.createWritingPrompt(anEmail);

    await operator.publishWritingPrompt(id);
    expect(await operator.getWritingPrompt(id)).toMatchObject({ state: "published" });

    await operator.hideWritingPrompt(id);
    expect(await operator.getWritingPrompt(id)).toMatchObject({ state: "hidden" });

    await operator.publishWritingPrompt(id);
    expect(await operator.getWritingPrompt(id)).toMatchObject({ state: "published" });
  });

  it("hides only a published prompt", async () => {
    const operator = await withOperator();
    const id = await operator.createWritingPrompt(anEmail);

    await expect(operator.hideWritingPrompt(id)).rejects.toThrow();
    expect(await operator.getWritingPrompt(id)).toMatchObject({ state: "draft" });
  });

  it("deletes a prompt", async () => {
    const operator = await withOperator();
    const id = await operator.createWritingPrompt(anEmail);
    await operator.publishWritingPrompt(id);

    await operator.deleteWritingPrompt(id);

    expect(await operator.getWritingPrompt(id)).toBeNull();
    expect(await operator.listWritingPrompts({})).toEqual([]);
  });

  it("lists prompts by level, oldest first within a level, filtered by level, Writing Type, topic and state", async () => {
    const operator = await withOperator();
    const b1Passage = await operator.createWritingPrompt({ ...anEmail, level: "B1", type: "dich-doan" });
    const a2Toeic = await operator.createWritingPrompt(anEmail);
    const a2Sentence = await operator.createWritingPrompt({ ...anEmail, type: "dich-cau", topic: "am-thuc" });
    await operator.publishWritingPrompt(a2Sentence);
    await operator.publishWritingPrompt(b1Passage);
    await operator.hideWritingPrompt(b1Passage);

    const ids = async (filter: Parameters<typeof operator.listWritingPrompts>[0]) =>
      (await operator.listWritingPrompts(filter)).map((prompt) => prompt.id);

    expect(await ids({})).toEqual([a2Toeic, a2Sentence, b1Passage]);
    expect(await ids({ level: "A2" })).toEqual([a2Toeic, a2Sentence]);
    expect(await ids({ type: "dich-doan" })).toEqual([b1Passage]);
    expect(await ids({ topic: "am-thuc" })).toEqual([a2Sentence]);
    expect(await ids({ topic: "du-lich" })).toEqual([a2Toeic, b1Passage]);
    expect(await ids({ state: "published" })).toEqual([a2Sentence]);
    expect(await ids({ state: "hidden" })).toEqual([b1Passage]);
    expect(await ids({ level: "A2", type: "toeic-writing", state: "draft" })).toEqual([a2Toeic]);
    expect((await operator.listWritingPrompts({ level: "A2" }))[0]).toEqual({
      id: a2Toeic,
      level: "A2",
      type: "toeic-writing",
      topic: "du-lich",
      english: anEmail.english,
      minWords: 50,
      maxWords: 80,
      state: "draft",
    });
  });

  it("moves a prompt to the end of its new level", async () => {
    const operator = await withOperator();
    const first = await operator.createWritingPrompt({ ...anEmail, level: "B1" });
    const moved = await operator.createWritingPrompt(anEmail);
    const last = await operator.createWritingPrompt({ ...anEmail, level: "B1" });

    await operator.saveWritingPrompt(moved, { ...anEmail, level: "B1" });

    expect((await operator.listWritingPrompts({})).map((p) => p.id)).toEqual([first, last, moved]);
  });
});
