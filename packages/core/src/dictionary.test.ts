import { describe, expect, it } from "vitest";
import { newWordTerm } from ".";
import { courseFile, createTestCore, deckFile as deck, wordInput } from "./testing";

const now = new Date("2026-12-16T01:00:00Z");

/** A Learner whose Word Library holds `words`, given as terms or whole Words. */
async function setup(words: (string | ReturnType<typeof wordInput>)[]) {
  const test = await createTestCore({ now });
  await test.importDecks(
    deck("bo-tu", [], { words: words.map((w) => (typeof w === "string" ? wordInput(w) : w)) }),
  );
  const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
  const [saved] = await test.core.wordLists(learner.id);

  /** What matches `text` for the Learner, as "book (n)"; guesses do not. */
  async function found(text: string, learnerId = learner.id) {
    const { words, guessed } = await test.core.lookUpWords(learnerId, text);
    return (guessed ? [] : words).map((w) => `${w.term} (${w.partOfSpeech})`);
  }

  /** What a press on `word` gives the Learner, each Word as "book (n)". */
  async function pressed(word: string, learnerId = learner.id) {
    const parts = await test.core.lookUpPressedWord(learnerId, word);
    return parts.map(({ text, words }) => ({
      text,
      words: words.map((w) => `${w.term} (${w.partOfSpeech})`),
    }));
  }

  /** What a press on each of `words` gives, by word. */
  async function pressedEach(words: string[]) {
    const got: Record<string, Awaited<ReturnType<typeof pressed>>> = {};
    for (const word of words) got[word] = await pressed(word);
    return got;
  }

  return { ...test, learner, saved: saved.id, found, pressed, pressedEach };
}

describe("Dictionary", () => {
  it("puts the exact term first, then terms starting with the text, then phrases with a word starting with it", async () => {
    const { found } = await setup([
      "check book",
      "bookshelf",
      "guest booking",
      "book",
      "bookcase",
      "booking",
      "notebook",
      "agenda",
    ]);

    expect(await found("book")).toEqual([
      "book (n)",
      "booking (n)",
      "bookcase (n)",
      "bookshelf (n)",
      "check book (n)",
      "guest booking (n)",
    ]);
  });

  it("gives the same term once for each part of speech", async () => {
    const { found } = await setup([
      wordInput("book", { partOfSpeech: "v" }),
      wordInput("book", { partOfSpeech: "n" }),
    ]);

    expect(await found("book")).toEqual(["book (n)", "book (v)"]);
  });

  it("gives every match, 30 at a time, and says how many there are", async () => {
    const terms = Array.from({ length: 31 }, (_, i) => `port${i + 10}`);
    const { core, learner } = await setup(terms);

    const first = await core.lookUpWords(learner.id, "port");
    const rest = await core.lookUpWords(learner.id, "port", 30);

    expect(first.total).toBe(31);
    expect(first.words.map((w) => w.term)).toEqual(terms.slice(0, 30));
    expect(rest.words.map((w) => w.term)).toEqual(["port40"]);
  });

  it("offers the terms spelled most like a text that matches none, and says so", async () => {
    const { core, learner } = await setup(["receive", "relieve", "believe", "that", "which", "agenda"]);
    async function offered(text: string) {
      const { words, guessed } = await core.lookUpWords(learner.id, text);
      return { guessed, terms: words.map((w) => w.term) };
    }

    // Letters swapped come before one letter wrong, then the same first letter.
    expect(await offered("recieve")).toEqual({
      guessed: true,
      terms: ["receive", "relieve", "believe"],
    });
    expect(await offered("Beleive")).toEqual({
      guessed: true,
      terms: ["believe", "receive"],
    });
    expect(await offered("taht")).toEqual({ guessed: true, terms: ["that"] });
    expect(await offered("wich")).toEqual({ guessed: true, terms: ["which"] });
  });

  it("guesses nothing when the text matches, is under 4 letters or is like no term", async () => {
    const { core, learner } = await setup(["house", "mouse", "cat"]);

    expect(await core.lookUpWords(learner.id, "house")).toMatchObject({
      guessed: false,
      words: [{ term: "house" }],
    });
    for (const text of ["cot", "zzqqzzqq", "x".repeat(300)]) {
      expect(await core.lookUpWords(learner.id, text)).toEqual({
        words: [],
        total: 0,
        guessed: false,
      });
    }
  });

  it("never guesses another Learner's Personal Word", async () => {
    const { core, learner, saved, signUp } = await setup(["agenda"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await core.addPersonalWord(learner.id, saved, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });

    expect((await core.lookUpWords(learner.id, "onbording")).words).toHaveLength(1);
    expect((await core.lookUpWords(other.id, "onbording")).words).toEqual([]);
  });

  it("ignores case and extra spaces, in the text and in the term", async () => {
    const { found } = await setup(["check book", "English"]);

    expect(await found("  CHECK   Book ")).toEqual(["check book (n)"]);
    expect(await found("english")).toEqual(["English (n)"]);
  });

  it("takes % and _ as plain characters", async () => {
    const { found } = await setup(["agenda", "100% cotton"]);

    expect(await found("%")).toEqual([]);
    expect(await found("a_enda")).toEqual([]);
    expect(await found("100%")).toEqual(["100% cotton (n)"]);
  });

  it("finds nothing for a blank text", async () => {
    const { found } = await setup(["agenda"]);

    expect(await found("")).toEqual([]);
    expect(await found("   ")).toEqual([]);
  });

  it("finds nothing for a text the library does not have", async () => {
    const { found } = await setup(["agenda"]);

    expect(await found("onboarding")).toEqual([]);
    expect(await found("age\u0000nda")).toEqual([]);
  });

  it("finds Library Words in no published Deck", async () => {
    const { signInOperator, found } = await setup(["agenda"]);
    const operator = await signInOperator();

    await operator.hideCuratedDeck("bo-tu");

    expect(await found("agenda")).toEqual(["agenda (n)"]);
  });

  it("finds the Learner's own Personal Words, marked so, and never another Learner's", async () => {
    const { core, learner, saved, signUp, found } = await setup(["board"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await core.addPersonalWord(learner.id, saved, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });

    expect((await core.lookUpWords(learner.id, "onb")).words).toMatchObject([
      { term: "onboarding", meaning: "hội nhập", personal: true },
    ]);
    expect((await core.lookUpWords(learner.id, "board")).words).toMatchObject([
      { term: "board", personal: false },
    ]);
    expect(await found("onb", other.id)).toEqual([]);
  });

  it("says which of the Learner's lists hold each Word, and whether they learned it", async () => {
    const { core, learner, saved, signUp } = await setup(["memo", "memory"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    const work = await core.createWordList(learner.id, "Công việc");
    const [memo, memory] = (await core.lookUpWords(learner.id, "memo")).words;
    expect(memo).toMatchObject({ term: "memo", learned: false, listIds: [] });

    await core.saveWord(learner.id, memo.id, work);
    await core.saveWord(learner.id, memo.id);
    await core.finishLesson(learner.id, [{ wordId: memory.id, missed: false }]);

    expect((await core.lookUpWords(learner.id, "memo")).words).toMatchObject([
      { term: "memo", learned: false, listIds: [saved, work] },
      { term: "memory", learned: true, listIds: [] },
    ]);
    expect((await core.lookUpWords(other.id, "memo")).words).toMatchObject([
      { term: "memo", learned: false, listIds: [] },
      { term: "memory", learned: false, listIds: [] },
    ]);
  });

  it("gives the lowest CEFR level of the published Decks that hold a Word, or none", async () => {
    const test = await createTestCore({ now });
    await test.core.importContent({
      courses: [
        courseFile("toeic"),
        courseFile("ielts", { levelScale: "ielts" }),
        courseFile("giao-tiep", { levelScale: "cefr" }),
      ],
      decks: [
        deck("b1", ["memo", "agenda"], { level: "550-784" }),
        deck("b2", ["memo", "minutes"], { course: "ielts", level: "5.5-6.5" }),
        deck("a1", ["memo", "budget"], { course: "giao-tiep", level: "A1" }),
      ],
    });
    const operator = await test.signInOperator();
    await operator.hideCuratedDeck("a1");
    const learner = await test.core.ensureLearner(await test.signUp("lan@example.com"));
    const [saved] = await test.core.wordLists(learner.id);
    await test.core.addPersonalWord(learner.id, saved.id, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });

    async function levelOf(term: string) {
      return (await test.core.lookUpWords(learner.id, term)).words[0].level;
    }

    expect(await levelOf("memo")).toBe("B1");
    expect(await levelOf("minutes")).toBe("B2");
    expect(await levelOf("budget")).toBeNull();
    expect(await levelOf("onboarding")).toBeNull();
  });
});

describe("A word pressed in a line", () => {
  it("gives the Words that are exactly it, one for each part of speech, and none only starting with it", async () => {
    const { pressed } = await setup([
      wordInput("book", { partOfSpeech: "v" }),
      "book",
      "booking",
      "check book",
    ]);

    expect(await pressed("book")).toEqual([{ text: "book", words: ["book (n)", "book (v)"] }]);
  });

  it("ignores case, the punctuation around it and which apostrophe is written", async () => {
    const { pressed } = await setup(["snow", "o'clock", "Mr.", "p.m."]);

    expect(await pressed("“Snow,”")).toEqual([{ text: "snow", words: ["snow (n)"] }]);
    expect(await pressed("o’clock.")).toEqual([{ text: "o'clock", words: ["o'clock (n)"] }]);
    expect(await pressed("Mr.")).toEqual([{ text: "mr", words: ["Mr. (n)"] }]);
    expect(await pressed("p.m.")).toEqual([{ text: "p.m", words: ["p.m. (n)"] }]);
  });

  it("gives a part without Words for a word the library does not have, guessing none", async () => {
    const { pressed } = await setup(["agenda"]);

    expect(await pressed("agneda")).toEqual([{ text: "agneda", words: [] }]);
    expect(await pressed("%")).toEqual([]);
  });

  it("looks up nothing for a number in digits or a blank", async () => {
    const { pressed } = await setup(["agenda"]);

    expect(await pressed("26th")).toEqual([]);
    expect(await pressed("$1,500.")).toEqual([]);
    expect(await pressed(" — ")).toEqual([]);
    expect(await pressed("")).toEqual([]);
  });

  it("finds the Learner's own Personal Words, and never another Learner's", async () => {
    const { core, learner, saved, signUp, pressed } = await setup(["board"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await core.addPersonalWord(learner.id, saved, {
      term: "onboarding",
      partOfSpeech: "n",
      meaning: "hội nhập",
    });

    const [mine] = await core.lookUpPressedWord(learner.id, "Onboarding");
    expect(mine.words).toMatchObject([{ meaning: "hội nhập", personal: true, listIds: [saved] }]);
    expect(await pressed("onboarding", other.id)).toEqual([{ text: "onboarding", words: [] }]);
  });

  it("says whether the Learner learned the Word, and its CEFR level", async () => {
    const { core, learner } = await setup(["memo"]);
    const press = async () => (await core.lookUpPressedWord(learner.id, "memo"))[0].words;
    const [memo] = await press();
    expect(memo).toMatchObject({ learned: false, level: "B1" });

    await core.finishLesson(learner.id, [{ wordId: memo.id, missed: false }]);

    expect(await press()).toMatchObject([{ learned: true }]);
  });
});

describe("A pressed word that is a form of another", () => {
  const verb = (term: string) => wordInput(term, { partOfSpeech: "v" });
  const adjective = (term: string) => wordInput(term, { partOfSpeech: "adj" });

  it("finds the word a regular form is of", async () => {
    const { pressedEach } = await setup([
      ...["want", "study", "watch", "stop", "agree", "make", "lie", "panic"].map(verb),
      ...["large", "big", "busy"].map(adjective),
      ...["book", "movie", "businessman"],
      wordInput("few", { partOfSpeech: "det" }),
      wordInput("near", { partOfSpeech: "prep" }),
    ]);

    const wanted = {
      wants: "want (v)",
      studies: "study (v)",
      watches: "watch (v)",
      stopped: "stop (v)",
      studied: "study (v)",
      agreed: "agree (v)",
      making: "make (v)",
      lying: "lie (v)",
      largest: "large (adj)",
      bigger: "big (adj)",
      busier: "busy (adj)",
      books: "book (n)",
      movies: "movie (n)",
      businessmen: "businessman (n)",
      panicked: "panic (v)",
      fewer: "few (det)",
      nearest: "near (prep)",
    };

    expect(await pressedEach(Object.keys(wanted))).toEqual(
      Object.fromEntries(Object.entries(wanted).map(([word, base]) => [word, [{ text: word, words: [base] }]])),
    );
  });

  it("finds every word an irregular form is of", async () => {
    const { pressedEach } = await setup([
      ...["go", "be", "do", "have", "leave"].map(verb),
      ...["child", "leaf", "base", "basis"],
      adjective("good"),
      wordInput("well", { partOfSpeech: "adv" }),
    ]);

    const wanted = {
      went: ["go (v)"],
      children: ["child (n)"],
      was: ["be (v)"],
      did: ["do (v)"],
      has: ["have (v)"],
      better: ["good (adj)", "well (adv)"],
      leaves: ["leaf (n)", "leave (v)"],
      bases: ["base (n)", "basis (n)"],
    };

    expect(await pressedEach(Object.keys(wanted))).toEqual(
      Object.fromEntries(Object.entries(wanted).map(([word, bases]) => [word, [{ text: word, words: bases }]])),
    );
  });

  it("puts the Word that is exactly it first, and says which are found by their Base Form", async () => {
    const { core, learner } = await setup([verb("leave"), adjective("left")]);

    const [part] = await core.lookUpPressedWord(learner.id, "Left");

    expect(part.words).toMatchObject([
      { term: "left", viaBaseForm: false },
      { term: "leave", viaBaseForm: true },
    ]);
  });

  it("gives a Base Form only as the part of speech it is a form of, or as any when there is nothing else", async () => {
    const { pressed } = await setup(["leave", verb("leave"), "evening", adjective("even"), "plan"]);

    expect(await pressed("left")).toEqual([{ text: "left", words: ["leave (v)"] }]);
    expect(await pressed("evening")).toEqual([{ text: "evening", words: ["evening (n)"] }]);
    expect(await pressed("planned")).toEqual([{ text: "planned", words: ["plan (n)"] }]);
  });

  it("takes no word that only ends like a form for one", async () => {
    const { pressed } = await setup([
      ...["see", "bed", "tap"].map(verb),
      ...["own", "the", "off"].map(adjective),
      ...["seed", "sing"],
    ]);

    expect(await pressed("seed")).toEqual([{ text: "seed", words: ["seed (n)"] }]);
    for (const word of ["owner", "thing", "offer", "taped", "singer"]) {
      expect(await pressed(word)).toEqual([{ text: word, words: [] }]);
    }
  });

  it("finds the Learner's own Personal Word by its Base Form, and never another Learner's", async () => {
    const { core, learner, saved, signUp, pressed } = await setup(["board"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await core.addPersonalWord(learner.id, saved, { term: "onboard", partOfSpeech: "v", meaning: "hội nhập" });

    expect(await pressed("onboarded")).toEqual([{ text: "onboarded", words: ["onboard (v)"] }]);
    expect(await pressed("onboarded", other.id)).toEqual([{ text: "onboarded", words: [] }]);
  });

  it("leaves the Dictionary's own look-up as it is", async () => {
    const { found } = await setup([verb("go")]);

    expect(await found("went")).toEqual([]);
  });
});

describe("A pressed word made of several", () => {
  it("splits a contraction, and leaves 's and 'd out as they mean too much", async () => {
    const { pressedEach } = await setup(["do", "not", "will", "can", "i", "let", "us", "could", "have", "it", "people"]);

    const wanted = {
      "don't": ["do", "not"],
      "won’t": ["will", "not"],
      "can't": ["can", "not"],
      "I'll": ["i", "will"],
      "Let's": ["let", "us"],
      "couldn't've": ["could", "not", "have"],
      "it's": ["it"],
      "people's": ["people"],
      "I'd": ["i"],
    };

    expect(await pressedEach(Object.keys(wanted))).toEqual(
      Object.fromEntries(Object.entries(wanted).map(([word, texts]) => [word, texts.map((text) => ({ text, words: [`${text} (n)`] }))])),
    );
  });

  it("finds each part by its Base Form too, and keeps a part the library does not have", async () => {
    const { pressed } = await setup([wordInput("be", { partOfSpeech: "v" })]);

    expect(await pressed("I'm")).toEqual([
      { text: "i", words: [] },
      { text: "am", words: ["be (v)"] },
    ]);
  });

  it("puts a contraction that is itself a Word before its parts", async () => {
    const { core, learner, saved, pressed } = await setup(["do", "not"]);
    await core.addPersonalWord(learner.id, saved, { term: "don’t", partOfSpeech: "v", meaning: "đừng" });

    expect((await pressed("Don't")).map((part) => part.text)).toEqual(["don't", "do", "not"]);
  });

  it("looks up a word with a hyphen whole, and in parts only when there is no such Word", async () => {
    const { pressed } = await setup(["well-known", "well", "known", "speaker", "covid"]);

    expect(await pressed("well-known")).toEqual([{ text: "well-known", words: ["well-known (n)"] }]);
    expect(await pressed("well-speakers")).toEqual([
      { text: "well", words: ["well (n)"] },
      { text: "speakers", words: ["speaker (n)"] },
    ]);
    const { pressed: pressedWithParts } = await setup(["well", "known"]);
    expect(await pressedWithParts("well-known")).toEqual([
      { text: "well", words: ["well (n)"] },
      { text: "known", words: ["known (n)"] },
    ]);
    expect(await pressed("Covid-19")).toEqual([{ text: "covid", words: ["covid (n)"] }]);
  });
});

describe("A phrase looked up as a pressed word", () => {
  const phrase = (term: string) => wordInput(term, { partOfSpeech: "phrase" });

  it("is found whole, whatever its case, extra spaces, the punctuation around it and its apostrophes", async () => {
    const { pressed } = await setup([phrase("in charge of"), "in", "charge", phrase("don't mention it"), "well-known fact"]);

    for (const text of ["in charge of", "In  Charge\n of", " “in charge of,” "]) {
      expect(await pressed(text)).toEqual([{ text: "in charge of", words: ["in charge of (phrase)"] }]);
    }
    expect(await pressed("Don’t mention it!")).toEqual([
      { text: "don't mention it", words: ["don't mention it (phrase)"] },
    ]);
    expect(await pressed("well-known fact")).toEqual([{ text: "well-known fact", words: ["well-known fact (n)"] }]);
  });

  it("stays one part without Words when the library does not have it, never split into its words", async () => {
    const { pressed } = await setup(["blue", "cheese", "well", "known", "fact", "it", "what", phrase("blue cheese salad")]);

    for (const text of ["blue cheese", "well-known fact", "what it's", "3 blue cheeses"]) {
      expect(await pressed(text)).toEqual([{ text, words: [] }]);
    }
    expect(await pressed("1 500")).toEqual([]);
  });

  it("is found when the Word itself ends with punctuation", async () => {
    const { core, learner, saved, pressed } = await setup(["board"]);
    await core.addPersonalWord(learner.id, saved, { term: "What’s up?", partOfSpeech: "phrase", meaning: "có gì mới không" });

    for (const text of ["What's up?", "what's up"]) {
      expect(await pressed(text)).toEqual([{ text: "what's up", words: ["What’s up? (phrase)"] }]);
    }
  });

  it("is found by the Base Form of its first word, whatever its part of speech, after the Words that are exactly it", async () => {
    const { core, learner, pressed } = await setup([
      phrase("give up"),
      wordInput("give up", { partOfSpeech: "v" }),
      phrase("look forward to"),
      phrase("left behind"),
      phrase("leave behind"),
      phrase("quiz night"),
      phrase("by foot"),
    ]);

    expect(await pressed("Gave up")).toEqual([{ text: "gave up", words: ["give up (phrase)", "give up (v)"] }]);
    expect(await pressed("looking forward to")).toEqual([
      { text: "looking forward to", words: ["look forward to (phrase)"] },
    ]);
    const [part] = await core.lookUpPressedWord(learner.id, "left behind");
    expect(part.words.map((w) => [w.term, w.viaBaseForm])).toEqual([
      ["left behind", false],
      ["leave behind", true],
    ]);
    // Of a noun and of a verb, but one Word.
    expect(await pressed("quizzes night")).toEqual([{ text: "quizzes night", words: ["quiz night (phrase)"] }]);
    // Only the first word is taken back to its Base Form.
    expect(await pressed("by feet")).toEqual([{ text: "by feet", words: [] }]);
  });

  it("is found among the Learner's own Personal Words, never another Learner's", async () => {
    const { core, learner, saved, signUp, pressed } = await setup(["board"]);
    const other = await core.ensureLearner(await signUp("minh@example.com"));
    await core.addPersonalWord(learner.id, saved, { term: "Circle back", partOfSpeech: "v", meaning: "bàn lại sau" });

    for (const text of ["circle back", "circled back"]) {
      expect(await pressed(text)).toEqual([{ text, words: ["Circle back (v)"] }]);
      expect(await pressed(text, other.id)).toEqual([{ text, words: [] }]);
    }
  });
});

describe("The term a pressed word is added as", () => {
  /** The term for `part`, else the whole, of the `at`-th word of `line`. */
  const termOf = (line: string, at: number, part?: string) =>
    newWordTerm(line.split(" "), at, part ?? line.split(" ")[at].toLowerCase().replace(/[^\p{L}'-]/gu, ""));

  it("is in lower case when only the start of a sentence gives it a capital", () => {
    expect(termOf("Snow fell all night.", 0)).toBe("snow");
    expect(termOf("It fell. Snow is cold.", 2)).toBe("snow");
    expect(termOf("“Really? Snow?”", 0)).toBe("really");
    expect(termOf("“Really? Snow?”", 1)).toBe("snow");
    expect(termOf('She said, "Snow is cold."', 2)).toBe("snow");
    expect(termOf("- Snow is cold.", 1)).toBe("snow");
    expect(termOf("So was I. It's great value.", 3, "it")).toBe("it");
    expect(termOf("Come at 5 p.m. The door is open.", 4)).toBe("the");
  });

  it("keeps a capital the word has anywhere", () => {
    expect(termOf("We met Tom on Monday.", 2)).toBe("Tom");
    expect(termOf("We met Tom on Monday.", 4)).toBe("Monday");
    expect(termOf("Ask Dr. Smith.", 2)).toBe("Smith");
    expect(termOf("Ask J. Smith.", 2)).toBe("Smith");
    expect(termOf("NASA sent it.", 0)).toBe("NASA");
    expect(termOf("I know.", 0)).toBe("I");
    expect(termOf("A dog barked.", 0)).toBe("a");
  });

  it("is the part pressed, without what stands around it", () => {
    expect(termOf("We saw Tom's, too.", 2, "tom")).toBe("Tom");
    expect(termOf("I'll go.", 0, "i")).toBe("I");
    expect(termOf("I'll go.", 0, "will")).toBe("will");
    expect(termOf("Anglo-American trade grew.", 0, "american")).toBe("American");
    expect(termOf("Come at six o’clock.", 3, "o'clock")).toBe("o'clock");
  });
});
