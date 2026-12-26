import { describe, expect, it } from "vitest";
import {
  AiNotConfiguredError,
  WORD_DRAFTS_PER_DAY,
  WordDraftFailedError,
  WordDraftNoneError,
  WordDraftLimitError,
  WordDraftTermError,
  type WordDraft,
  type WordWriter,
} from ".";
import { createFakeWordWriter, createTestCore, deckFile, fakeWordDrafts } from "./testing";

const now = new Date("2026-12-18T03:00:00Z");

async function setup(writer: WordWriter | null = createFakeWordWriter()) {
  const test = await createTestCore({ now, wordWriter: writer ?? undefined });
  await test.importDecks(deckFile("hop-hanh", ["agenda", "draft"]));
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const [saved] = await test.core.wordLists(learner.id);
  return { ...test, learner, saved: saved.id };
}

/** A whole draft of `term` as `partOfSpeech`, with `overrides`. */
function draft(term: string, partOfSpeech: string, overrides: Partial<WordDraft> = {}): WordDraft {
  return { ...fakeWordDrafts(term, [partOfSpeech])[0], ...overrides };
}

describe("Drafting Words with AI", () => {
  it("drafts every part of speech of a term, whole, and saves nothing", async () => {
    const { core, learner, saved } = await setup();

    const { drafts, costUsd } = await core.draftWords(learner.id, "  Ambergris ");

    expect(drafts).toEqual([
      {
        term: "Ambergris",
        partOfSpeech: "n",
        meaning: "nghĩa n của Ambergris",
        ipaUk: "/Ambergris-uk/",
        ipaUs: "/Ambergris-us/",
        example: "An example with Ambergris.",
        exampleTranslation: "Một ví dụ với Ambergris.",
        definition: "what Ambergris means as n",
        definitionTranslation: "nghĩa của Ambergris khi là n",
      },
      expect.objectContaining({ term: "Ambergris", partOfSpeech: "v" }),
    ]);
    expect(costUsd).toBe(0.0012);
    expect((await core.wordList(learner.id, saved))!.words).toEqual([]);
    expect((await core.lookUpWords(learner.id, "ambergris")).total).toBe(0);
  });

  it("saves the draft the Learner picks as a Personal Word", async () => {
    const { core, learner, saved } = await setup();

    const { drafts } = await core.draftWords(learner.id, "ambergris");
    await core.addPersonalWord(learner.id, saved, { ...drafts[0], meaning: "long diên hương" });

    expect((await core.wordList(learner.id, saved))!.words).toMatchObject([
      { term: "ambergris", partOfSpeech: "n", meaning: "long diên hương", personal: true },
    ]);
  });

  it("drafts only the parts of speech neither the library nor the Learner has", async () => {
    const writer = createFakeWordWriter({
      write: (request) => fakeWordDrafts(request.term, ["n", "v", "adj"]),
    });
    const { core, learner, saved } = await setup(writer);
    await core.addPersonalWord(learner.id, saved, draft("Draft", "adj"));

    const { drafts } = await core.draftWords(learner.id, "DRAFT");

    expect(writer.calls).toEqual([{ term: "DRAFT", skip: ["adj", "n"], max: 4 }]);
    expect(drafts.map((d) => [d.term, d.partOfSpeech])).toEqual([["DRAFT", "v"]]);
  });

  it("does not skip a part of speech only another Learner wrote", async () => {
    const writer = createFakeWordWriter();
    const { core, learner, signUp } = await setup(writer);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    const [otherSaved] = await core.wordLists(other.id);
    await core.addPersonalWord(other.id, otherSaved.id, draft("ambergris", "n"));

    const { drafts } = await core.draftWords(learner.id, "ambergris");

    expect(writer.calls[0].skip).toEqual([]);
    expect(drafts.map((d) => d.partOfSpeech)).toEqual(["n", "v"]);
  });

  it("keeps only whole drafts, one per part of speech, four at most", async () => {
    const long = "x".repeat(201);
    const writer = createFakeWordWriter({
      write: () => [
        draft("ambergris", "noun"),
        draft("ambergris", "v", { meaning: "  " }),
        draft("ambergris", "adj", { definition: long }),
        draft("ambergris", "adv", { definitionTranslation: long }),
        draft("ambergris", "n", { meaning: " long  diên hương " }),
        draft("ambergris", "n", { meaning: "lần hai" }),
        draft("something else", "prep"),
        draft("AMBERGRIS", "conj"),
        draft("ambergris", "pron"),
        draft("ambergris", "num"),
        draft("ambergris", "det"),
      ],
    });
    const { core, learner } = await setup(writer);

    const { drafts } = await core.draftWords(learner.id, "ambergris");

    expect(drafts.map((d) => [d.term, d.partOfSpeech, d.meaning])).toEqual([
      ["ambergris", "n", "long diên hương"],
      ["ambergris", "prep", "nghĩa prep của something else"],
      ["AMBERGRIS", "conj", "nghĩa conj của AMBERGRIS"],
      ["ambergris", "pron", "nghĩa pron của ambergris"],
    ]);
  });

  it("asks once more when AI fails or gives nothing usable, adding up the cost", async () => {
    const writer = createFakeWordWriter({
      write: (request, attempt) =>
        attempt === 1 ? [draft(request.term, "n", { example: "" })] : fakeWordDrafts(request.term, ["n"]),
    });
    const { core, learner } = await setup(writer);

    const { drafts, costUsd } = await core.draftWords(learner.id, "ambergris");

    expect(drafts).toHaveLength(1);
    expect(costUsd).toBe(0.0024);
    expect(writer.calls).toHaveLength(2);
  });

  it.each([
    ["fails twice", () => new Error("AI is down")],
    ["gives nothing usable twice", () => [draft("ambergris", "n", { example: "" })]],
    ["gives no readable answer twice", () => null],
  ])("is an error when AI %s", async (_, write) => {
    const writer = createFakeWordWriter({ write });
    const { core, learner } = await setup(writer);

    await expect(core.draftWords(learner.id, "ambergris")).rejects.toThrow(WordDraftFailedError);
    expect(writer.calls).toHaveLength(2);
  });

  it("says so when AI knows no such word, asked twice, and takes no try", async () => {
    const writer = createFakeWordWriter({ write: () => [] });
    const { core, learner } = await setup(writer);

    const refused = core.draftWords(learner.id, "zzzzzz");

    await expect(refused).rejects.toThrow(WordDraftNoneError);
    await expect(refused).rejects.toMatchObject({ has: [] });
    expect(writer.calls).toHaveLength(2);
    expect((await core.wordDraftAllowance(learner.id)).remaining).toBe(WORD_DRAFTS_PER_DAY);
  });

  it("tells a word with no part of speech left to draft from one AI does not know", async () => {
    const { core, learner } = await setup(createFakeWordWriter({ write: () => [] }));

    const refused = core.draftWords(learner.id, "agenda");

    await expect(refused).rejects.toThrow(WordDraftNoneError);
    await expect(refused).rejects.toMatchObject({ has: ["n"] });
  });

  it("does not take one empty answer before a failure for an unknown word", async () => {
    const writer = createFakeWordWriter({
      write: (_, attempt) => (attempt === 1 ? [] : new Error("AI is down")),
    });
    const { core, learner } = await setup(writer);

    await expect(core.draftWords(learner.id, "ambergris")).rejects.toThrow(WordDraftFailedError);
  });

  it.each(["", "   ", "a".repeat(51)])("refuses the term %j without asking AI", async (term) => {
    const writer = createFakeWordWriter();
    const { core, learner } = await setup(writer);

    await expect(core.draftWords(learner.id, term)).rejects.toThrow(WordDraftTermError);
    expect(writer.calls).toEqual([]);
  });

  it("refuses to draft without AI, while the Learner can still write the Word", async () => {
    const { core, learner, saved } = await setup(null);

    expect(core.canDraftWords).toBe(false);
    await expect(core.draftWords(learner.id, "ambergris")).rejects.toThrow(AiNotConfiguredError);
    await core.addPersonalWord(learner.id, saved, { term: "ambergris", partOfSpeech: "n", meaning: "long diên hương" });
    expect((await core.wordList(learner.id, saved))!.words).toHaveLength(1);
  });
});

describe("The daily limit on AI drafting", () => {
  /** Has AI draft Words `times` times for the Learner. */
  async function draftTimes(core: Awaited<ReturnType<typeof setup>>["core"], learnerId: string, times: number) {
    for (let i = 0; i < times; i++) await core.draftWords(learnerId, `word${i}`);
  }

  it("counts each request down from 30 a day", async () => {
    const { core, learner } = await setup();

    expect(await core.wordDraftAllowance(learner.id)).toEqual({
      remaining: WORD_DRAFTS_PER_DAY,
      resetsAt: new Date("2026-12-18T17:00:00Z"),
    });
    expect((await core.draftWords(learner.id, "ambergris")).remaining).toBe(29);
    expect((await core.wordDraftAllowance(learner.id)).remaining).toBe(29);
  });

  it("counts a request once, even when AI is asked twice", async () => {
    const writer = createFakeWordWriter({
      write: (request, attempt) => (attempt === 1 ? [] : fakeWordDrafts(request.term, ["n"])),
    });
    const { core, learner } = await setup(writer);

    expect((await core.draftWords(learner.id, "ambergris")).remaining).toBe(29);
  });

  it("refuses the 31st request of the day without asking AI, saying when tries come back", async () => {
    const writer = createFakeWordWriter();
    const { core, learner } = await setup(writer);
    await draftTimes(core, learner.id, WORD_DRAFTS_PER_DAY);

    const refused = core.draftWords(learner.id, "ambergris");

    await expect(refused).rejects.toThrow(WordDraftLimitError);
    await expect(refused).rejects.toMatchObject({ resetsAt: new Date("2026-12-18T17:00:00Z") });
    expect(writer.calls).toHaveLength(WORD_DRAFTS_PER_DAY);
    expect((await core.wordDraftAllowance(learner.id)).remaining).toBe(0);
  });

  it("gives the tries back when the Learner's new day starts, in their timezone", async () => {
    const { core, clock, learner, setTimezone } = await setup();
    await setTimezone(learner.id, "America/New_York");
    await draftTimes(core, learner.id, WORD_DRAFTS_PER_DAY);

    // 22:00 on 17 December in New York.
    expect((await core.wordDraftAllowance(learner.id)).resetsAt).toEqual(new Date("2026-12-18T05:00:00Z"));
    clock.set(new Date("2026-12-18T05:00:00Z"));

    expect((await core.wordDraftAllowance(learner.id)).remaining).toBe(WORD_DRAFTS_PER_DAY);
    expect((await core.draftWords(learner.id, "ambergris")).remaining).toBe(29);
  });

  it("does not count a request that fails", async () => {
    const writer = createFakeWordWriter({ write: () => new Error("AI is down") });
    const { core, learner } = await setup(writer);

    await expect(core.draftWords(learner.id, "ambergris")).rejects.toThrow(WordDraftFailedError);
    await expect(core.draftWords(learner.id, " ")).rejects.toThrow(WordDraftTermError);

    expect((await core.wordDraftAllowance(learner.id)).remaining).toBe(WORD_DRAFTS_PER_DAY);
  });

  it("does not count a request AI answers later than the caller waits for", async () => {
    const writer: WordWriter = { writeDrafts: () => new Promise(() => {}) };
    const { core, learner } = await setup(writer);

    await expect(core.draftWords(learner.id, "ambergris", 20)).rejects.toThrow(WordDraftFailedError);

    expect((await core.wordDraftAllowance(learner.id)).remaining).toBe(WORD_DRAFTS_PER_DAY);
  }, 3000);

  it("lets no more than 30 requests through when they come at once", async () => {
    const writer = createFakeWordWriter();
    const { core, learner } = await setup(writer);
    await draftTimes(core, learner.id, WORD_DRAFTS_PER_DAY - 2);

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) => core.draftWords(learner.id, `at-once${i}`)),
    );

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(results.filter((r) => r.status === "rejected").map((r) => r.reason)).toEqual(
      Array(3).fill(expect.any(WordDraftLimitError)),
    );
  });

  it("counts each Learner's tries apart, and still lets one with none left write a Word", async () => {
    const { core, learner, saved, signUp } = await setup();
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await draftTimes(core, learner.id, WORD_DRAFTS_PER_DAY);

    expect((await core.wordDraftAllowance(other.id)).remaining).toBe(WORD_DRAFTS_PER_DAY);
    await core.addPersonalWord(learner.id, saved, { term: "ambergris", partOfSpeech: "n", meaning: "long diên hương" });
    expect((await core.wordList(learner.id, saved))!.words).toHaveLength(1);
  });
});
