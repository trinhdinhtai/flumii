import { describe, expect, it } from "vitest";
import {
  LibraryWordExistsError,
  LibraryWordHasCardsError,
  LibraryWordInputError,
  NotOperatorError,
} from ".";
import { createTestCore, deckFile, wordInput } from "./testing";

const now = new Date("2026-11-30T01:00:00Z");

/**
 * An Operator with the published Decks "hop-hanh" and "email", which share
 * "agenda", and an empty draft Deck `draft`.
 */
async function setup() {
  const test = await createTestCore({ now });
  await test.importDecks(
    deckFile("hop-hanh", ["agenda", "minutes"], { topic: "cong-viec" }),
    deckFile("email", ["inbox", "agenda"], { topic: "truyen-thong" }),
  );
  const operator = await test.signInOperator();
  const draft = await operator.createDraftDeck("toeic", {
    level: "550-784",
    topicKey: "an-uong",
  });
  /** The id of the Library Word `term` (a noun). */
  const idOf = async (term: string) =>
    (await operator.findLibraryWord(term, "n"))!.id;
  return { ...test, operator, draft, idOf };
}

describe("Operator editing Library Words", () => {
  it("is refused to a Learner", async () => {
    const { core, signUp } = await setup();
    const userId = await signUp("lan@example.com");

    await expect(core.asOperator(userId)).rejects.toThrow(NotOperatorError);
    for (const action of [
      "getLibraryWord",
      "editLibraryWord",
      "deleteLibraryWord",
    ]) {
      expect(core).not.toHaveProperty(action);
    }
  });

  it("shows a Library Word with the Decks that have it, whatever their state", async () => {
    const { operator, draft, idOf } = await setup();
    const agenda = await idOf("agenda");
    await operator.addWordToDeck(draft, agenda);

    const details = await operator.getLibraryWord(agenda);
    expect(details).toMatchObject({
      word: { id: agenda, ...wordInput("agenda") },
      hasCards: false,
    });
    expect(
      details!.decks.map((d) => [d.slug, d.topic.name, d.state]),
    ).toEqual([
      [draft, "Ăn uống", "draft"],
      ["hop-hanh", "Công việc", "published"],
      ["email", "Truyền thông", "published"],
    ]);
    expect(await operator.getLibraryWord(crypto.randomUUID())).toBeNull();
  });

  it("edits a Library Word, tidied, for every Deck that has it", async () => {
    const { core, operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    await operator.editLibraryWord(agenda, {
      ...wordInput("agenda"),
      term: " Agenda ",
      meaning: "  chương trình  họp ",
    });

    const edited = {
      id: agenda,
      ...wordInput("agenda"),
      audioUk: null,
      audioUs: null,
      term: "Agenda",
      meaning: "chương trình họp",
    };
    expect((await operator.getLibraryWord(agenda))?.word).toEqual(edited);
    expect((await core.getCuratedDeck("email"))?.words[1]).toEqual(edited);
  });

  it("changes a Definition, tidied, for every Deck that has it", async () => {
    const { core, operator, idOf } = await setup();
    const agenda = await idOf("agenda");
    const definitions = async () => {
      const { definition, definitionTranslation } = (await core.getCuratedDeck("email"))!.words[1];
      return [definition, definitionTranslation];
    };

    await operator.editLibraryWord(agenda, {
      ...wordInput("agenda"),
      definition: " a list of things  to discuss ",
      definitionTranslation: "danh sách việc  cần bàn",
    });
    expect(await definitions()).toEqual(["a list of things to discuss", "danh sách việc cần bàn"]);

    await operator.editLibraryWord(agenda, { ...wordInput("agenda"), definition: "a plan" });
    expect(await definitions()).toEqual(["a plan", "một từ chỉ agenda"]);
  });

  it("refuses an edit that clears either half of a Definition, naming it", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    const error = await operator
      .editLibraryWord(agenda, { ...wordInput("agenda"), definition: "  ", definitionTranslation: undefined })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LibraryWordInputError);
    expect(error).toMatchObject({ fields: ["definition", "definitionTranslation"], tooLong: [] });
    expect((await operator.getLibraryWord(agenda))?.word.definition).toBe("a word for agenda");
  });

  it("refuses a Definition longer than 200 characters, naming each", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    const error = await operator
      .editLibraryWord(agenda, {
        ...wordInput("agenda"),
        meaning: "",
        definition: "a".repeat(200),
        definitionTranslation: "b".repeat(201),
      })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LibraryWordInputError);
    expect(error).toMatchObject({ fields: ["meaning"], tooLong: ["definitionTranslation"] });
    expect((await operator.getLibraryWord(agenda))?.word.definition).toBe("a word for agenda");
  });

  it("refuses an edit that makes a Word the library has, or leaves a field blank", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    const clash = operator.editLibraryWord(agenda, wordInput("minutes"));
    await expect(clash).rejects.toThrow(LibraryWordExistsError);
    await expect(clash).rejects.toMatchObject({ word: { id: await idOf("minutes") } });
    await expect(
      operator.editLibraryWord(agenda, { ...wordInput("agenda"), meaning: " " }),
    ).rejects.toThrow(LibraryWordInputError);
    expect((await operator.getLibraryWord(agenda))?.word).toEqual({
      id: agenda,
      ...wordInput("agenda"),
      audioUk: null,
      audioUs: null,
    });
  });

  it("deletes a Library Word no Learner has a Card for, taking it out of its Decks", async () => {
    const { operator, idOf } = await setup();
    const agenda = await idOf("agenda");

    await operator.deleteLibraryWord(agenda);

    expect(await operator.getLibraryWord(agenda)).toBeNull();
    expect(await operator.findLibraryWord("agenda", "n")).toBeNull();
    expect((await operator.deckWords("email")).map((w) => w.term)).toEqual(["inbox"]);
  });

  it("can't delete a Library Word a Learner has a Card for", async () => {
    const { core, operator, signUp, idOf } = await setup();
    const agenda = await idOf("agenda");
    const learner = await core.ensureLearner(await signUp("lan@example.com"));
    await core.finishLesson(learner.id, [{ wordId: agenda, missed: false }]);

    expect((await operator.getLibraryWord(agenda))?.hasCards).toBe(true);
    await expect(operator.deleteLibraryWord(agenda)).rejects.toThrow(
      LibraryWordHasCardsError,
    );
    expect(await operator.getLibraryWord(agenda)).toMatchObject({
      word: { id: agenda },
      decks: [{ slug: "hop-hanh" }, { slug: "email" }],
    });
    expect(await core.reviewHistory(learner.id, agenda)).toHaveLength(1);
  });
});
