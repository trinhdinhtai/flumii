import { describe, expect, it } from "vitest";
import {
  AiNotConfiguredError,
  WordDraftFailedError,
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
    ["gives nothing usable twice", () => [] as WordDraft[]],
  ])("is an error when AI %s", async (_, write) => {
    const writer = createFakeWordWriter({ write });
    const { core, learner } = await setup(writer);

    await expect(core.draftWords(learner.id, "ambergris")).rejects.toThrow(WordDraftFailedError);
    expect(writer.calls).toHaveLength(2);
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
