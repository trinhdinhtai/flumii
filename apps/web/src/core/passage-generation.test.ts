import { describe, expect, it } from "vitest";
import { AiNotConfiguredError, PassageCountError } from ".";
import { createFakePassageWriter, createTestCore } from "./testing";

const now = new Date("2026-11-30T08:00:00Z");

describe("Generating Passages with AI", () => {
  it("estimates a run's cost and Sentences without asking AI for anything", async () => {
    const { operator, writer, meetings } = await withWriter();

    expect(
      await operator.estimatePassageBatch({
        level: "A2",
        length: "medium",
        topicId: meetings.id,
        count: 3,
      }),
    ).toEqual({ count: 3, sentences: { min: 24, max: 36 }, costUsd: 0.03 });
    expect(writer.calls).toEqual([]);
  });

  it.each([0, 6, 2.5])("refuses a run of %j Passages", async (count) => {
    const { operator, writer, meetings } = await withWriter();
    const batch = { level: "B1", length: "short", topicId: meetings.id, count } as const;

    await expect(operator.estimatePassageBatch(batch)).rejects.toThrow(
      PassageCountError,
    );
    await expect(operator.generatePassages(batch)).rejects.toThrow(
      PassageCountError,
    );
    expect(writer.calls).toEqual([]);
  });

  it("refuses to generate Passages when no AI is set up", async () => {
    const test = await createTestCore({ now });
    const userId = await test.signUp("op@example.com");
    await test.setOperator("op@example.com", true);
    const operator = await test.core.asOperator(userId);
    const [topic] = await test.core.listTopics();
    const batch = { level: "B1", length: "short", topicId: topic.id, count: 1 } as const;

    expect(operator.canGeneratePassages).toBe(false);
    await expect(operator.generatePassages(batch)).rejects.toThrow(
      AiNotConfiguredError,
    );
  });

  it("generates draft Passages from AI with the chosen level, length and Topic", async () => {
    const { operator, meetings } = await withWriter();

    const run = await operator.generatePassages({
      level: "B1",
      length: "short",
      topicId: meetings.id,
      count: 2,
    });

    expect(run).toEqual({
      created: [expect.any(String), expect.any(String)],
      missing: 0,
      costUsd: 0.021,
    });
    expect(await operator.getPassage(run.created[0])).toEqual({
      id: run.created[0],
      level: "B1",
      length: "short",
      topic: meetings,
      state: "draft",
      source: "ai",
      english: [1, 2, 3, 4].map((i) => `Sentence ${i} of Tình huống 1.`),
      vietnamese: [1, 2, 3, 4].map((i) => `Câu ${i} của Tình huống 1.`),
    });
    expect(await operator.listPassages({})).toEqual([
      expect.objectContaining({ source: "ai", state: "draft" }),
      expect.objectContaining({ source: "ai", state: "draft" }),
    ]);
  });
});

describe("Generating Passages with AI when it goes wrong", () => {
  const batch = (topicId: string, count: number) =>
    ({ level: "A2", length: "short", topicId, count }) as const;
  const fourPairs = (scenario: string) =>
    [1, 2, 3, 4].map((i) => ({
      english: `Sentence ${i} of ${scenario}.`,
      vietnamese: `Câu ${i} của ${scenario}.`,
    }));

  it("tries a failed Passage once more and keeps it when that works", async () => {
    const { operator, writer, meetings } = await withWriter({
      write: (brief, attempt) =>
        attempt === 1 ? new Error("503") : fourPairs(brief.scenario),
    });

    const run = await operator.generatePassages(batch(meetings.id, 1));

    expect(run).toMatchObject({ created: [expect.any(String)], missing: 0 });
    expect(writer.calls.filter((c) => c.kind === "write")).toHaveLength(2);
  });

  it("keeps the Passages that were written when another fails twice", async () => {
    const { operator, meetings } = await withWriter({
      write: (brief) =>
        brief.scenario === "Tình huống 2"
          ? new Error("429")
          : fourPairs(brief.scenario),
    });

    const run = await operator.generatePassages(batch(meetings.id, 3));

    expect(run).toMatchObject({ missing: 1 });
    expect(run.created).toHaveLength(2);
    expect(
      (await operator.listPassages({})).map((p) => p.firstSentence).sort(),
    ).toEqual(["Sentence 1 of Tình huống 1.", "Sentence 1 of Tình huống 3."]);
  });

  it.each([
    ["too few Sentences", [{ english: "Hi.", vietnamese: "Chào." }]],
    [
      "an empty side",
      [
        ...[1, 2, 3].map((i) => ({ english: `S${i}.`, vietnamese: `C${i}.` })),
        { english: "S4.", vietnamese: "  " },
      ],
    ],
  ])(
    "counts a Passage with %s twice as missing and saves nothing for it",
    async (_, pairs) => {
      const { operator, writer, meetings } = await withWriter({
        write: () => pairs,
      });

      const run = await operator.generatePassages(batch(meetings.id, 1));

      expect(run).toEqual({ created: [], missing: 1, costUsd: 0.021 });
      expect(writer.calls.filter((c) => c.kind === "write")).toHaveLength(2);
      expect(await operator.listPassages({})).toEqual([]);
    },
  );

  it("counts every Passage as missing when planning fails twice", async () => {
    const { operator, writer, meetings } = await withWriter({
      scenarios: () => new Error("timeout"),
    });

    expect(await operator.generatePassages(batch(meetings.id, 3))).toEqual({
      created: [],
      missing: 3,
      costUsd: 0,
    });
    expect(writer.calls.map((c) => c.kind)).toEqual(["plan", "plan"]);
  });

  it("counts the Passages AI planned no situation for as missing", async () => {
    const { operator, meetings } = await withWriter({
      scenarios: () => ["Email xin dời họp", " email  xin dời họp ", "Biên bản"],
    });

    const run = await operator.generatePassages(batch(meetings.id, 4));

    expect(run).toMatchObject({ missing: 2 });
    expect(run.created).toHaveLength(2);
  });

  it("tells AI the openings of Passages with the same level and Topic, to avoid them", async () => {
    const { core, operator, writer, meetings } = await withWriter();
    const office = (await core.listTopics()).find((t) => t.name === "Văn phòng")!;
    const add = (level: "A2" | "B1", topicId: string, english: string) =>
      operator.createPassage({
        level,
        length: "short",
        topicId,
        english,
        vietnamese: "Một.",
      });
    await add("A2", meetings.id, "The meeting moved to Friday. Sorry.");
    await add("B1", meetings.id, "Quarterly results are in.");
    await add("A2", office.id, "The printer is broken.");

    await operator.generatePassages(batch(meetings.id, 1));

    expect(writer.calls[0]).toMatchObject({
      kind: "plan",
      level: "A2",
      length: "short",
      topic: "Họp hành",
      count: 1,
      avoid: ["The meeting moved to Friday."],
    });
  });
});

async function withWriter(
  options: Parameters<typeof createFakePassageWriter>[0] = {},
) {
  const writer = createFakePassageWriter(options);
  const test = await createTestCore({ now, passageWriter: writer });
  const userId = await test.signUp("op@example.com");
  await test.setOperator("op@example.com", true);
  const meetings = (await test.core.listTopics()).find(
    (topic) => topic.name === "Họp hành",
  )!;
  return {
    ...test,
    writer,
    meetings,
    operator: await test.core.asOperator(userId),
  };
}
