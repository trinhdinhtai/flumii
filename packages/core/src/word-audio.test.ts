import { describe, expect, it } from "vitest";
import {
  createFakeWordAudio,
  createTestCore,
  deckFile,
  wordInput,
} from "./testing";

const now = new Date("2026-12-02T01:00:00Z");

/** A core with Word audio faked, and the published Deck "hop-hanh". */
async function setup(fake = createFakeWordAudio()) {
  const test = await createTestCore({ now, wordAudio: fake.wordAudio });
  await test.importDecks(deckFile("hop-hanh", ["agenda", "minutes"]));
  /** The Words of "hop-hanh", as a Learner sees them. */
  const words = async () => (await test.core.getCuratedDeck("hop-hanh"))!.words;
  return { ...test, ...fake, words };
}

describe("Word audio", () => {
  it("speaks each Word in a British and an American accent", async () => {
    const { core, words, heard } = await setup();

    await core.generateWordAudio();

    const [agenda, minutes] = await words();
    expect(heard(agenda.audioUk)).toBe("uk:agenda");
    expect(heard(agenda.audioUs)).toBe("us:agenda");
    expect(heard(minutes.audioUk)).toBe("uk:minutes");
    expect(heard(minutes.audioUs)).toBe("us:minutes");
  });

  it("uses the audio already in the store for a database that has none, without speaking it again", async () => {
    const fake = createFakeWordAudio();
    await (await setup(fake)).core.generateWordAudio();
    const said = fake.spoken.length;

    const { core, words, heard, spoken } = await setup(fake);
    expect(await core.generateWordAudio()).toEqual({ made: 4, failed: 0 });

    expect(spoken).toHaveLength(said);
    const [agenda] = await words();
    expect(heard(agenda.audioUs)).toBe("us:agenda");
  });

  it("makes only the audio of the Words it is given", async () => {
    const { core, words, heard, spoken } = await setup();
    const [agenda] = await words();

    expect(await core.generateWordAudio([agenda.id])).toEqual({ made: 2, failed: 0 });

    const [spokenAgenda, minutes] = await words();
    expect(heard(spokenAgenda.audioUk)).toBe("uk:agenda");
    expect(minutes.audioUk).toBeNull();
    expect(spoken).toEqual(["uk:agenda", "us:agenda"]);
  });

  it("leaves a Word it cannot speak without audio, and makes it next time", async () => {
    let down = true;
    const { core, words, heard } = await setup(
      createFakeWordAudio({
        fail: (term, accent) => down && term === "agenda" && accent === "uk",
      }),
    );

    expect(await core.generateWordAudio()).toEqual({ made: 3, failed: 1 });
    const [agenda, minutes] = await words();
    expect(agenda.audioUk).toBeNull();
    expect(heard(agenda.audioUs)).toBe("us:agenda");
    expect(heard(minutes.audioUk)).toBe("uk:minutes");

    down = false;
    expect(await core.generateWordAudio()).toEqual({ made: 1, failed: 0 });
    expect(heard((await words())[0].audioUk)).toBe("uk:agenda");
  });

  it("speaks a term once for every Word that has it, whatever its case", async () => {
    const { core, importDecks, spoken, heard } = await setup();
    await core.generateWordAudio();
    await importDecks(
      deckFile("dat-cho", [], {
        words: [wordInput("Book", { partOfSpeech: "v" }), wordInput("book")],
      }),
    );

    await core.generateWordAudio();

    const [verb, noun] = (await core.getCuratedDeck("dat-cho"))!.words;
    expect(noun.audioUs).toBe(verb.audioUs);
    expect(heard(verb.audioUs)?.toLowerCase()).toBe("us:book");
    expect(spoken.filter((s) => s.toLowerCase() === "us:book")).toHaveLength(1);
  });

  it("speaks a Word again when an Operator changes its term, and only then", async () => {
    const { core, words, heard, signInOperator } = await setup();
    await core.generateWordAudio();
    const operator = await signInOperator();
    const [agenda, minutes] = await words();

    await operator.editLibraryWord(minutes.id, {
      ...wordInput("Minutes"),
      meaning: "biên bản",
    });
    await operator.editLibraryWord(agenda.id, wordInput("schedule"));

    const [schedule, edited] = await words();
    expect(edited.audioUk).toBe(minutes.audioUk);
    expect(schedule.audioUk).toBeNull();
    expect(schedule.audioUs).toBeNull();

    await core.generateWordAudio();
    const [spoken] = await words();
    expect(heard(spoken.audioUk)).toBe("uk:schedule");
    expect(heard(spoken.audioUs)).toBe("us:schedule");
  });
});

describe("Personal Word audio", () => {
  /** A Learner with their "Đã lưu" list, on a core with Word audio faked. */
  async function withLearner(fake = createFakeWordAudio()) {
    const test = await setup(fake);
    const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
    const [saved] = await test.core.wordLists(learner.id);
    /** The Word `term` in the Learner's "Đã lưu". */
    const word = async (term: string) =>
      (await test.core.wordList(learner.id, saved.id))!.words.find((w) => w.term === term)!;
    const add = (term: string, partOfSpeech = "n") =>
      test.core.addPersonalWord(learner.id, saved.id, { term, partOfSpeech, meaning: `nghĩa của ${term}` });
    return { ...test, learner, saved: saved.id, word, add };
  }

  it("speaks a Personal Word in a British and an American accent", async () => {
    const { core, add, word, heard } = await withLearner();
    const id = await add("ambergris");

    expect(await core.generateWordAudio([id])).toEqual({ made: 2, failed: 0 });

    const ambergris = await word("ambergris");
    expect(heard(ambergris.audioUk)).toBe("uk:ambergris");
    expect(heard(ambergris.audioUs)).toBe("us:ambergris");
  });

  it("uses the audio a Library Word with the same term has, without speaking it again", async () => {
    const { core, add, word, words, spoken } = await withLearner();
    await core.generateWordAudio();
    const [agenda] = await words();
    const id = await add("Agenda", "v");

    expect(await core.generateWordAudio([id])).toEqual({ made: 2, failed: 0 });

    const mine = await word("Agenda");
    expect(mine.audioUk).toBe(agenda.audioUk);
    expect(mine.audioUs).toBe(agenda.audioUs);
    expect(spoken.filter((s) => s.endsWith("agenda"))).toHaveLength(2);
  });

  it("lets a Library Word use the audio a Personal Word with the same term has", async () => {
    const { core, add, word, importDecks, spoken } = await withLearner();
    await core.generateWordAudio([await add("onboarding")]);
    await importDecks(deckFile("nhan-su", ["onboarding"]));

    await core.generateWordAudio();

    const [library] = (await core.getCuratedDeck("nhan-su"))!.words;
    expect(library.audioUk).toBe((await word("onboarding")).audioUk);
    expect(spoken.filter((s) => s.endsWith("onboarding"))).toHaveLength(2);
  });

  it("speaks a Personal Word again when the Learner changes its term, and only then", async () => {
    const { core, learner, add, word, heard } = await withLearner();
    const kickoff = await add("kickoff");
    const onboarding = await add("onboarding");
    await core.generateWordAudio();
    const before = await word("kickoff");

    await core.editPersonalWord(learner.id, kickoff, { term: "Kickoff", partOfSpeech: "n", meaning: "buổi khởi động" });
    await core.editPersonalWord(learner.id, onboarding, { term: "induction", partOfSpeech: "n", meaning: "hội nhập" });

    const recased = await word("Kickoff");
    expect(recased.audioUk).toBe(before.audioUk);
    expect(recased.audioUs).toBe(before.audioUs);
    const renamed = await word("induction");
    expect(renamed.audioUk).toBeNull();
    expect(renamed.audioUs).toBeNull();

    await core.generateWordAudio([onboarding]);
    expect(heard((await word("induction")).audioUs)).toBe("us:induction");
  });

  it("keeps a Personal Word without audio when TTS fails, and makes it in a later run", async () => {
    let down = true;
    const { core, add, word, heard } = await withLearner(
      createFakeWordAudio({ fail: (term) => down && term === "ambergris" }),
    );

    const id = await add("ambergris");
    expect(await core.generateWordAudio([id])).toEqual({ made: 0, failed: 2 });
    expect(await word("ambergris")).toMatchObject({ term: "ambergris", audioUk: null, audioUs: null });

    down = false;
    // With "agenda" and "minutes" of the Deck, also still without audio.
    expect(await core.generateWordAudio()).toEqual({ made: 6, failed: 0 });
    expect(heard((await word("ambergris")).audioUk)).toBe("uk:ambergris");
  });
});
