import { describe, expect, it } from "vitest";
import type { DefinitionRequest, DefinitionWriter } from ".";
import { createTestCore, deckFile, wordInput } from "./testing";

const now = new Date("2026-12-07T01:00:00Z");

/**
 * A DefinitionWriter that defines each Word from its term, as `answer` says,
 * and remembers the batches it was asked for.
 */
function fakeWriter(
  answer: (request: DefinitionRequest) => object | null = (r) => ({
    key: r.key,
    definition: `the meaning of ${r.term}`,
    definitionTranslation: `nghĩa của ${r.term}`,
  }),
) {
  const batches: DefinitionRequest[][] = [];
  const writer: DefinitionWriter = {
    async writeDefinitions(requests) {
      batches.push(requests);
      return {
        result: requests.map(answer).filter((a) => a !== null) as never,
        costUsd: 0.01,
      };
    },
  };
  return { writer, batches };
}

async function setup(writer: DefinitionWriter) {
  const test = await createTestCore({ now, definitionWriter: writer });
  await test.importDecks(
    deckFile("hop-hanh", [], {
      words: [
        wordInput("agenda", { meaning: "chương trình họp", example: "Read the agenda." }),
        wordInput("minutes"),
        wordInput("memo", { definition: "a short note", definitionTranslation: "ghi chú ngắn" }),
      ],
    }),
  );
  await test.clearDefinition("agenda");
  await test.clearDefinition("minutes");
  /** The Definition of each Word of the Deck, by term. */
  async function definitions() {
    const { words } = (await test.core.getCuratedDeck("hop-hanh"))!;
    return Object.fromEntries(words.map((w) => [w.term, [w.definition, w.definitionTranslation]]));
  }
  return { ...test, definitions };
}

describe("Filling the Definitions of Library Words with AI", () => {
  it("fills every Library Word that has none, tidied, sending its meaning and example", async () => {
    const { writer, batches } = fakeWriter((r) => ({
      key: r.key,
      definition: ` the meaning  of ${r.term} `,
      definitionTranslation: `nghĩa của ${r.term}`,
    }));
    const { core, definitions } = await setup(writer);

    const run = await core.fillLibraryWordDefinitions();

    expect(run).toMatchObject({ filled: 2, problems: [], costUsd: 0.01 });
    expect(batches.flat()).toEqual([
      expect.objectContaining({
        term: "agenda",
        partOfSpeech: "n",
        meaning: "chương trình họp",
        example: "Read the agenda.",
      }),
      expect.objectContaining({ term: "minutes" }),
    ]);
    expect(await definitions()).toEqual({
      agenda: ["the meaning of agenda", "nghĩa của agenda"],
      minutes: ["the meaning of minutes", "nghĩa của minutes"],
      memo: ["a short note", "ghi chú ngắn"],
    });
  });

  it("asks in batches of at most `batchSize` Words", async () => {
    const { writer, batches } = fakeWriter();
    const { core } = await setup(writer);

    await core.fillLibraryWordDefinitions({ batchSize: 1 });

    expect(batches.map((b) => b.map((r) => r.term))).toEqual([["agenda"], ["minutes"]]);
  });

  it("fills only the missing half of a Definition", async () => {
    const { writer, batches } = fakeWriter();
    const { core, importDecks, clearDefinition, definitions } = await setup(writer);
    await importDecks(
      deckFile("email", [], { topic: "truyen-thong", words: [wordInput("memo"), wordInput("inbox", { definition: "where emails arrive" })] }),
    );
    await clearDefinition("inbox", ["definitionTranslation"]);

    await core.fillLibraryWordDefinitions();

    expect(batches.flat().map((r) => r.term)).toEqual(["agenda", "inbox", "minutes"]);
    const { words } = (await core.getCuratedDeck("email"))!;
    expect(words.map((w) => [w.term, w.definition, w.definitionTranslation])).toEqual([
      ["memo", "a short note", "ghi chú ngắn"],
      ["inbox", "where emails arrive", "nghĩa của inbox"],
    ]);
    expect((await definitions()).memo).toEqual(["a short note", "ghi chú ngắn"]);
  });

  it("asks about only the first `limit` Words", async () => {
    const { writer, batches } = fakeWriter();
    const { core } = await setup(writer);

    expect(await core.fillLibraryWordDefinitions({ limit: 1 })).toMatchObject({ filled: 1 });
    expect(await core.fillLibraryWordDefinitions({ limit: 0 })).toMatchObject({ filled: 0 });
    expect(batches.map((b) => b.map((r) => r.term))).toEqual([["agenda"]]);
  });

  it("copies Definitions written elsewhere into the Library Words missing them, by term and part of speech", async () => {
    const { writer, batches } = fakeWriter();
    const { core, signUp, definitions } = await setup(writer);
    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    const list = await core.createWordList(learner.id, "Công việc");
    await core.addPersonalWord(learner.id, list, { term: "onboarding", partOfSpeech: "n", meaning: "hội nhập" });
    const define = (term: string, definition: string, definitionTranslation = `nghĩa: ${definition}`) => ({
      term,
      partOfSpeech: "n",
      definition,
      definitionTranslation,
    });

    const run = await core.copyLibraryWordDefinitions([
      define(" Agenda ", " a list  of topics "),
      define("memo", "something else"),
      define("onboarding", "settling in"),
      define("minutes", "b".repeat(201)),
    ]);

    expect(run).toEqual({ filled: 1, problems: ["minutes (n): definition must be at most 200 characters"], costUsd: 0 });
    expect(await definitions()).toEqual({
      agenda: ["a list of topics", "nghĩa: a list of topics"],
      minutes: ["", ""],
      memo: ["a short note", "ghi chú ngắn"],
    });
    const [personal] = (await core.wordList(learner.id, list))!.words;
    expect(personal.definition).toBe("");
    expect(batches).toEqual([]);
  });

  it("never touches a Personal Word", async () => {
    const { writer, batches } = fakeWriter();
    const { core, signUp } = await setup(writer);
    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    const list = await core.createWordList(learner.id, "Công việc");
    await core.addPersonalWord(learner.id, list, { term: "onboarding", partOfSpeech: "n", meaning: "hội nhập" });

    await core.fillLibraryWordDefinitions();

    expect(batches.flat().map((r) => r.term)).not.toContain("onboarding");
    const [word] = (await core.wordList(learner.id, list))!.words;
    expect([word.definition, word.definitionTranslation]).toEqual(["", ""]);
  });

  it("writes no answer that is blank, too long, missing or for a Word it did not ask about, and asks again next run", async () => {
    let firstRun = true;
    const { writer, batches } = fakeWriter((r) =>
      !firstRun
        ? { key: r.key, definition: "fixed", definitionTranslation: "đã sửa" }
        : r.term === "agenda"
          ? { key: r.key, definition: "a".repeat(201), definitionTranslation: "chương trình" }
          : { key: "nope", definition: "notes", definitionTranslation: "biên bản" },
    );
    const { core, definitions } = await setup(writer);

    const run = await core.fillLibraryWordDefinitions();

    expect(run.filled).toBe(0);
    expect(run.problems).toEqual([
      'agenda (n): definition must be at most 200 characters',
      'answered about "nope", which was not asked',
      "minutes (n): no answer",
    ]);
    expect((await definitions()).agenda).toEqual(["", ""]);

    firstRun = false;
    expect(await core.fillLibraryWordDefinitions()).toMatchObject({ filled: 2, problems: [] });
    expect(batches[1].map((r) => r.term)).toEqual(["agenda", "minutes"]);
    expect((await definitions()).agenda).toEqual(["fixed", "đã sửa"]);
  });

  it("reports a batch the AI failed on and goes on with the rest", async () => {
    let calls = 0;
    const { core, definitions } = await setup({
      async writeDefinitions(requests) {
        if (calls++ === 0) throw new Error("503 overloaded");
        return {
          result: requests.map((r) => ({ key: r.key, definition: "notes", definitionTranslation: "biên bản" })),
          costUsd: 0.01,
        };
      },
    });

    const run = await core.fillLibraryWordDefinitions({ batchSize: 1 });

    expect(run).toMatchObject({ filled: 1, problems: ["agenda (n): the AI failed: 503 overloaded"] });
    expect((await definitions()).minutes).toEqual(["notes", "biên bản"]);
  });
});
