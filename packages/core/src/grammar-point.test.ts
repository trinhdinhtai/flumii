import { describe, expect, it } from "vitest";
import { GRAMMAR_POINTS, GrammarPointError, type GrammarPointKey } from ".";
import { createFakeWordAudio, createTestCore } from "./testing";

const now = new Date("2026-12-24T08:00:00Z");

describe("The Grammar Point catalogue", () => {
  it("gives each point a key and a Vietnamese name no other point has", () => {
    const keys = GRAMMAR_POINTS.map(({ key }) => key);
    // Lowercased: two names told apart only by case would read as one.
    const names = GRAMMAR_POINTS.map(({ name }) => name.normalize("NFC").toLowerCase());

    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(names).size).toBe(names.length);
    for (const key of keys) expect(key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("has points heard often that no lesson teaches yet", () => {
    expect(GRAMMAR_POINTS).toEqual(
      expect.arrayContaining([
        { key: "question-tags", name: "Câu hỏi đuôi" },
        { key: "indirect-questions", name: "Câu hỏi gián tiếp" },
        expect.objectContaining({ key: "should" }),
        expect.objectContaining({ key: "might" }),
      ]),
    );
  });
});

const LESSON = {
  title: "Câu bị động",
  level: "B1",
  explanation: "Dùng khi không biết ai làm.",
  examples: [{ english: "It **was made** here.", vietnamese: "Nó được làm ở đây." }],
  exercises: [
    { kind: "gap", prompt: "It ___ made here.", answers: ["was"], explanation: "Chủ ngữ số ít." },
    { kind: "gap", prompt: "They ___ made here.", answers: ["were"], explanation: "Chủ ngữ số nhiều." },
  ],
} as const;

async function withLesson() {
  const test = await createTestCore({ now, wordAudio: createFakeWordAudio().wordAudio });
  const operator = await test.signInOperator();
  const { id, slug } = await operator.createGrammarLesson(LESSON);
  const save = (points: readonly GrammarPointKey[]) => operator.saveGrammarLesson(id, { ...LESSON, points });
  const points = async () => (await operator.getGrammarLesson(id))!.points;
  return { ...test, operator, id, slug, save, points };
}

describe("Choosing the Grammar Points a lesson teaches", () => {
  it("adds and takes away points of a draft, which starts with none", async () => {
    const { save, points } = await withLesson();
    expect(await points()).toEqual([]);

    await save(["passive-voice", "present-perfect"]);
    expect(await points()).toEqual(["passive-voice", "present-perfect"]);

    await save(["present-perfect"]);
    expect(await points()).toEqual(["present-perfect"]);

    await save([]);
    expect(await points()).toEqual([]);
  });

  it("keeps a point chosen twice once", async () => {
    const { save, points } = await withLesson();

    await save(["passive-voice", "present-perfect", "passive-voice"]);

    expect(await points()).toEqual(["passive-voice", "present-perfect"]);
  });

  it("changes the points of a published lesson, keeping the Learner's run under way", async () => {
    const { core, operator, signUp, id, slug, save, points } = await withLesson();
    await save(["passive-voice"]);
    await operator.generateGrammarAudio(id);
    await operator.publishGrammarLesson(id);
    const learnerId = (await core.ensureLearner(await signUp("learner@example.com"))).id;
    const run = (await core.startGrammarRun(learnerId, slug))!;
    await core.answerGrammarExercise(learnerId, run.runId, run.exercises[0].id, { kind: "gap", text: "was" });

    await save(["past-simple", "present-perfect"]);

    expect(await points()).toEqual(["past-simple", "present-perfect"]);
    const picked = (await core.startGrammarRun(learnerId, slug))!;
    expect(picked.runId).toBe(run.runId);
    expect(picked.exercises[0].answered).toMatchObject({ right: true });
  });

  it("refuses a point the catalogue does not have, saving nothing", async () => {
    const { save, points } = await withLesson();
    await save(["passive-voice"]);

    const refused = save(["present-perfect", "no-such-point" as GrammarPointKey]);

    await expect(refused).rejects.toThrow(GrammarPointError);
    await expect(refused).rejects.toMatchObject({ unknown: ["no-such-point"] });
    expect(await points()).toEqual(["passive-voice"]);
  });
});
