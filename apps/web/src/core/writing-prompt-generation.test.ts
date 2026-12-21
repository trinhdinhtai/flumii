import { describe, expect, it } from "vitest";
import { AiNotConfiguredError, WritingPromptCountError, WritingPromptGenerationError } from ".";
import { createFakeWritingPromptWriter, createTestCore, fakeWritingPrompts } from "./testing";

const now = new Date("2026-12-17T08:00:00Z");

async function withWriter(writer = createFakeWritingPromptWriter()) {
  const test = await createTestCore({ now, writingPromptWriter: writer });
  return { operator: await test.signInOperator(), writer };
}

const anIeltsBatch = { type: "ielts-writing", level: "B2", topic: "moi-truong", count: 3 } as const;

describe("Drafting Writing Prompts with AI", () => {
  it("estimates a run's count, word range and cost without asking AI for anything", async () => {
    const { operator, writer } = await withWriter();

    expect(await operator.estimateWritingPromptBatch(anIeltsBatch)).toEqual({
      count: 3,
      words: { min: 150, max: 250 },
      costUsd: 0.006,
    });
    expect(writer.calls).toEqual([]);
  });

  it.each([0, 11, 2.5])("refuses a run of %j Writing Prompts without asking AI", async (count) => {
    const { operator, writer } = await withWriter();
    const batch = { ...anIeltsBatch, count };

    await expect(operator.estimateWritingPromptBatch(batch)).rejects.toThrow(WritingPromptCountError);
    await expect(operator.generateWritingPrompts(batch)).rejects.toThrow(WritingPromptCountError);
    expect(writer.calls).toEqual([]);
  });

  it("refuses to draft Writing Prompts when no AI is set up, but an Operator still writes one", async () => {
    const test = await createTestCore({ now });
    const operator = await test.signInOperator();

    expect(operator.canGenerateWritingPrompts).toBe(false);
    await expect(operator.estimateWritingPromptBatch(anIeltsBatch)).rejects.toThrow(AiNotConfiguredError);
    await expect(operator.generateWritingPrompts(anIeltsBatch)).rejects.toThrow(AiNotConfiguredError);
    expect(await operator.listWritingPrompts({})).toEqual([]);
  });

  it("drafts the Writing Prompts written by AI, for the Operator to edit and publish", async () => {
    const { operator } = await withWriter();

    const run = await operator.generateWritingPrompts(anIeltsBatch);

    expect(run).toEqual({ created: [expect.any(String), expect.any(String), expect.any(String)], costUsd: 0.005 });
    expect(await operator.getWritingPrompt(run.created[1])).toEqual({
      id: run.created[1],
      level: "B2",
      type: "ielts-writing",
      topic: "moi-truong",
      english: "Prompt 2 about moi-truong.",
      vietnamese: "Đề 2 về moi-truong.",
      minWords: 150,
      maxWords: 250,
      ideas: [],
      usefulWords: [],
      state: "draft",
    });
    expect(await operator.listWritingPrompts({ state: "draft" })).toHaveLength(3);

    await operator.publishWritingPrompt(run.created[1]);
    expect(await operator.listWritingPrompts({ state: "published" })).toEqual([
      expect.objectContaining({ id: run.created[1], english: "Prompt 2 about moi-truong." }),
    ]);
  });

  it.each([
    ["A1", true, { min: 30, max: 50 }],
    ["A2", true, { min: 50, max: 80 }],
    ["B1", true, { min: 80, max: 120 }],
    ["B2", false, { min: 120, max: 175 }],
    ["C1", false, { min: 150, max: 225 }],
  ] as const)("asks AI for ideas and useful words only at A1–B1: %s", async (level, hints, words) => {
    const { operator, writer } = await withWriter();

    const run = await operator.generateWritingPrompts({ type: "toeic-writing", level, topic: "van-phong", count: 1 });

    expect(writer.calls).toEqual([
      { type: "toeic-writing", level, topic: "van-phong", count: 1, words, hints, avoid: [] },
    ]);
    const prompt = await operator.getWritingPrompt(run.created[0]);
    expect(prompt).toMatchObject({ minWords: words.min, maxWords: words.max });
    expect(prompt!.ideas.length > 0).toBe(hints);
    expect(prompt!.usefulWords.length > 0).toBe(hints);
  });

  it("does not keep an A1–B1 prompt AI wrote without ideas or useful words", async () => {
    const { operator, writer } = await withWriter(
      createFakeWritingPromptWriter({
        write: (brief, attempt) =>
          fakeWritingPrompts({ ...brief, hints: attempt > 1 }).map((prompt, i) =>
            i === 0 ? prompt : { ...prompt, usefulWords: attempt > 1 ? prompt.usefulWords : [] },
          ),
      }),
    );

    const run = await operator.generateWritingPrompts({ type: "dich-doan", level: "A2", topic: "am-thuc", count: 2 });

    expect(writer.calls).toHaveLength(2);
    expect(run).toEqual({ created: [expect.any(String), expect.any(String)], costUsd: 0.01 });
    for (const id of run.created) {
      expect(await operator.getWritingPrompt(id)).toMatchObject({ ideas: [expect.any(String), expect.any(String)] });
    }
  });

  it.each([
    ["fails", () => new Error("Gemini is down")],
    ["writes too few prompts", () => fakeWritingPrompts({ count: 1, topic: "du-lich", hints: false })],
    ["leaves a prompt blank", () => [{ english: " ", vietnamese: "Đề", ideas: [], usefulWords: [] }]],
  ])("drafts no Writing Prompt when AI %s twice", async (_, write) => {
    const { operator, writer } = await withWriter(createFakeWritingPromptWriter({ write }));

    await expect(
      operator.generateWritingPrompts({ type: "ielts-writing", level: "C1", topic: "cong-nghe", count: 2 }),
    ).rejects.toThrow(WritingPromptGenerationError);
    expect(writer.calls).toHaveLength(2);
    expect(await operator.listWritingPrompts({})).toEqual([]);
  });
});

describe("Telling AI what the Writing Prompts should be about", () => {
  it("passes the Operator's idea on to AI, tidied", async () => {
    const { operator, writer } = await withWriter();

    await operator.generateWritingPrompts({ ...anIeltsBatch, idea: "  Nhựa dùng một lần   ở siêu thị " });

    expect(writer.calls[0]).toMatchObject({ idea: "Nhựa dùng một lần ở siêu thị" });
  });

  it.each([undefined, "   "])("gives AI no idea when the Operator gave none: %j", async (idea) => {
    const { operator, writer } = await withWriter();

    await operator.generateWritingPrompts({ ...anIeltsBatch, idea });

    expect(writer.calls[0]).not.toHaveProperty("idea");
  });

  it("tells AI the prompts of the same Writing Type, level and topic, to write others", async () => {
    const { operator, writer } = await withWriter();
    const write = (english: string, level: "B2" | "C1", topic: "moi-truong" | "du-lich") =>
      operator.createWritingPrompt({
        level,
        topic,
        type: "ielts-writing",
        english,
        vietnamese: "Đề",
        minWords: 150,
        maxWords: 250,
        ideas: [],
        usefulWords: [],
      });
    await write("Should cars be banned from city centres?", "B2", "moi-truong");
    await write("Is recycling worth it?", "C1", "moi-truong");
    await write("Is tourism good for small towns?", "B2", "du-lich");

    await operator.generateWritingPrompts({ ...anIeltsBatch, count: 1 });

    expect(writer.calls[0].avoid).toEqual(["Should cars be banned from city centres?"]);
  });
});
