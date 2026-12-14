import { describe, expect, it } from "vitest";
import { gradeDictation, isDictationRight, repeatedLines, revealDictationLine } from "./dictation-text";

describe("Grading a typed Dictation Line", () => {
  it.each([
    ["the line as written", "Good morning, Anna.", "Good morning, Anna."],
    ["another letter case", "Good morning, Anna.", "GOOD morning, anna."],
    ["no punctuation", "Wait... is that you?", "wait is that you"],
    ["extra punctuation", "Yes I do.", "Yes, I do!"],
    ["a straight apostrophe for a curly one", "It’s late.", "it's late"],
    ["a curly apostrophe for a straight one", "It's late.", "it’s late"],
    ["a modifier letter for an apostrophe", "It's late.", "it\u02BCs late"],
    ["an acute accent for an apostrophe", "It's late.", "it\u00B4s late"],
    ["a prime for an apostrophe", "It's late.", "it\u2032s late"],
    ["no apostrophe", "It's late.", "its late"],
    ["extra spaces and line breaks", "See you soon.", "  see   you\n soon "],
    ["a space for a hyphen", "A well-known song.", "a well known song"],
    ["a hyphen for a space", "A well known song.", "a well-known song"],
  ])("accepts %s", (_, english, typed) => {
    expect(isDictationRight({ english, acceptedSpellings: [] }, typed)).toBe(true);
  });

  it.each([
    ["a wrong word", "good evening anna"],
    ["a missing word", "good morning"],
    ["an extra word", "good morning dear anna"],
    ["joined words", "goodmorning anna"],
    ["a split word", "good mor ning anna"],
    ["nothing", ""],
    ["only punctuation", " ... "],
  ])("refuses %s", (_, typed) => {
    expect(isDictationRight({ english: "Good morning, Anna.", acceptedSpellings: [] }, typed)).toBe(false);
  });

  it.each([
    ["at the start", "Colour matters here.", "color matters here"],
    ["in the middle", "The colour matters.", "The color matters."],
    ["at the end", "I like this colour.", "i like this color"],
    ["and the line's own spelling", "I like this colour.", "i like this colour"],
    ["at each place, mixed", "Colour by colour by colour.", "color by colour by color"],
  ])("accepts an Accepted Spelling %s", (_, english, typed) => {
    const line = { english, acceptedSpellings: [{ phrase: "colour", spelling: "color" }] };
    expect(isDictationRight(line, typed)).toBe(true);
  });

  it("accepts an Accepted Spelling with more or fewer words than its phrase", () => {
    const line = {
      english: "Meet me at ten thirty in the car park.",
      acceptedSpellings: [
        { phrase: "ten thirty", spelling: "1030" },
        { phrase: "ten thirty", spelling: "10:30" },
        { phrase: "car park", spelling: "carpark" },
      ],
    };

    expect(isDictationRight(line, "meet me at 1030 in the carpark")).toBe(true);
    expect(isDictationRight(line, "meet me at 10:30 in the car park")).toBe(true);
    expect(isDictationRight(line, "meet me at 10 in the car park")).toBe(false);
  });

  it("accepts an Accepted Spelling only where its whole phrase stands", () => {
    const line = {
      english: "Ten people came at ten thirty.",
      acceptedSpellings: [{ phrase: "ten thirty", spelling: "10 30" }],
    };

    expect(isDictationRight(line, "ten people came at 10 30")).toBe(true);
    expect(isDictationRight(line, "10 30 people came at ten thirty")).toBe(false);
  });

  it("does not let a word be left out for an Accepted Spelling without words", () => {
    const line = {
      english: "Ten percent off.",
      acceptedSpellings: [{ phrase: "percent", spelling: "%" }],
    };

    expect(isDictationRight(line, "ten off")).toBe(false);
  });

  it("does not accept “it is” for “it's”", () => {
    expect(isDictationRight({ english: "It's late.", acceptedSpellings: [] }, "it is late")).toBe(false);
  });
});

describe("Finding the first mistake in a typed Dictation Line", () => {
  const line = { english: "Good morning, Anna.", acceptedSpellings: [] };

  it("finds nothing in a right line", () => {
    expect(gradeDictation(line, "good morning anna")).toEqual({ right: true });
  });

  it("marks a wrong word, with the cursor after it", () => {
    expect(gradeDictation(line, "Good evening, Anna")).toEqual({
      right: false,
      mistake: { kind: "wrong-word", from: 5, to: 12, cursor: 12, answer: { from: 1, to: 2 } },
    });
  });

  it("marks the gap of a missing word before the next typed word", () => {
    expect(gradeDictation(line, "Good Anna")).toEqual({
      right: false,
      mistake: { kind: "missing-word", from: 5, to: 5, cursor: 5, answer: { from: 1, to: 2 } },
    });
  });

  it("marks the gap of a missing word at the end, after the last typed word", () => {
    expect(gradeDictation(line, "good morning. ")).toEqual({
      right: false,
      mistake: { kind: "missing-word", from: 12, to: 12, cursor: 12, answer: { from: 2, to: 3 } },
    });
  });

  it("marks an extra word, with no word of the line to answer it", () => {
    expect(gradeDictation(line, "good morning dear anna")).toEqual({
      right: false,
      mistake: { kind: "extra-word", from: 13, to: 17, cursor: 17, answer: { from: 2, to: 2 } },
    });
  });

  it("marks an extra word after the whole line", () => {
    expect(gradeDictation(line, "good morning anna hi")).toEqual({
      right: false,
      mistake: { kind: "extra-word", from: 18, to: 20, cursor: 20, answer: { from: 3, to: 3 } },
    });
  });

  it("marks joined words, with the cursor where they part", () => {
    expect(gradeDictation({ english: "We worked all day long.", acceptedSpellings: [] }, "we worked allday long")).toEqual({
      right: false,
      mistake: { kind: "joined-words", from: 10, to: 16, cursor: 13, answer: { from: 2, to: 4 } },
    });
  });

  it("marks three joined words, with the cursor where the first parts", () => {
    expect(gradeDictation({ english: "Not at all.", acceptedSpellings: [] }, "Notatall")).toEqual({
      right: false,
      mistake: { kind: "joined-words", from: 0, to: 8, cursor: 3, answer: { from: 0, to: 3 } },
    });
  });

  it.each([
    ["two parts", "every where today", 11],
    ["three parts", "every wh ere today", 12],
  ])("marks a word split in %s, with the cursor after its first part", (_, typed, to) => {
    expect(gradeDictation({ english: "Everywhere today.", acceptedSpellings: [] }, typed)).toEqual({
      right: false,
      mistake: { kind: "split-word", from: 0, to, cursor: 5, answer: { from: 0, to: 1 } },
    });
  });

  it("does not take a word split in four parts for a split word", () => {
    const grade = gradeDictation({ english: "Everywhere today.", acceptedSpellings: [] }, "ev ery wh ere today");

    expect(grade).toMatchObject({ right: false, mistake: { kind: "wrong-word", from: 0, to: 2 } });
  });

  it("marks the one wrong letter of a word of five letters", () => {
    expect(gradeDictation({ english: "I like apples.", acceptedSpellings: [] }, "i like applis")).toEqual({
      right: false,
      mistake: {
        kind: "wrong-letter",
        from: 7,
        to: 13,
        letter: { from: 11, to: 12 },
        cursor: 12,
        answer: { from: 2, to: 3 },
      },
    });
  });

  it("counts letters past an apostrophe to find the wrong one", () => {
    expect(gradeDictation({ english: "They're coming.", acceptedSpellings: [] }, "they'ra coming")).toMatchObject({
      mistake: { kind: "wrong-letter", from: 0, to: 7, letter: { from: 6, to: 7 }, cursor: 7 },
    });
  });

  it("takes one wrong letter in a word of four letters for a wrong word", () => {
    expect(gradeDictation({ english: "I like pear.", acceptedSpellings: [] }, "i like peer")).toMatchObject({
      mistake: { kind: "wrong-word", from: 7, to: 11 },
    });
  });

  it("takes two wrong letters for a wrong word", () => {
    expect(gradeDictation({ english: "I like apples.", acceptedSpellings: [] }, "i like appals")).toMatchObject({
      mistake: { kind: "wrong-word", from: 7, to: 13 },
    });
  });

  it.each([[""], ["  "], [" ... "]])("marks the first word as missing in %j", (typed) => {
    expect(gradeDictation(line, typed)).toEqual({
      right: false,
      mistake: { kind: "missing-word", from: 0, to: 0, cursor: 0, answer: { from: 0, to: 1 } },
    });
  });

  it("marks only the first mistake from the left", () => {
    expect(gradeDictation(line, "good evning dear")).toMatchObject({
      mistake: { kind: "wrong-word", from: 5, to: 11, answer: { from: 1, to: 2 } },
    });
  });

  it("finds the mistake in the part of a hyphenated word", () => {
    expect(gradeDictation({ english: "A well-known song.", acceptedSpellings: [] }, "a well-knwn song")).toMatchObject({
      mistake: { kind: "wrong-word", from: 7, to: 11, answer: { from: 2, to: 3 } },
    });
  });

  it("marks several missing words in a row as one gap", () => {
    expect(gradeDictation({ english: "I like big black cats.", acceptedSpellings: [] }, "i black cats")).toEqual({
      right: false,
      mistake: { kind: "missing-word", from: 2, to: 2, cursor: 2, answer: { from: 1, to: 3 } },
    });
  });

  it("finds the wrong letter in a word typed in decomposed accents", () => {
    // "café" with its accent as a mark of its own, then "x" for "s".
    expect(gradeDictation({ english: "The cafés open.", acceptedSpellings: [] }, "the cafe\u0301x open")).toMatchObject({
      mistake: { kind: "wrong-letter", letter: { from: 9, to: 10 }, cursor: 10 },
    });
  });

  describe("with Accepted Spellings", () => {
    const meet = {
      english: "Meet me at ten thirty in the car park.",
      acceptedSpellings: [
        { phrase: "ten thirty", spelling: "1030" },
        { phrase: "car park", spelling: "carpark" },
      ],
    };

    it("finds a mistake after a spelling", () => {
      expect(gradeDictation(meet, "meet me at 1030 in a car park")).toMatchObject({
        mistake: { kind: "wrong-word", from: 19, to: 20, answer: { from: 6, to: 7 } },
      });
    });

    it("finds a missing word after a spelling", () => {
      expect(gradeDictation(meet, "meet me at 1030 the carpark")).toMatchObject({
        mistake: { kind: "missing-word", from: 16, to: 16, answer: { from: 5, to: 6 } },
      });
    });

    it("finds a mistake where a spelling would stand, answered by the line as written", () => {
      expect(gradeDictation(meet, "meet me at 1031 in the car park")).toMatchObject({
        mistake: { kind: "wrong-word", from: 11, to: 15, answer: { from: 3, to: 4 } },
      });
    });

    const colour = { english: "Nice colour today.", acceptedSpellings: [{ phrase: "colour", spelling: "color" }] };

    it("marks an extra word before a spelling", () => {
      expect(gradeDictation(colour, "nice red color today")).toMatchObject({
        mistake: { kind: "extra-word", from: 5, to: 8 },
      });
    });

    it("marks a missing word before a spelling", () => {
      expect(gradeDictation(colour, "color today")).toMatchObject({
        mistake: { kind: "missing-word", from: 0, to: 0, answer: { from: 0, to: 1 } },
      });
    });

    it("marks one wrong letter in a spelling", () => {
      const line = { english: "Nice colours.", acceptedSpellings: [{ phrase: "colours", spelling: "colors" }] };

      expect(gradeDictation(line, "nice colars")).toMatchObject({
        mistake: { kind: "wrong-letter", letter: { from: 8, to: 9 } },
      });
    });

    it("finds a mistake after a spelling with fewer words than its phrase", () => {
      expect(gradeDictation(meet, "meet me at ten thirty in the carpark now")).toMatchObject({
        mistake: { kind: "extra-word", from: 37, to: 40, answer: { from: 9, to: 9 } },
      });
    });
  });
});

describe("Revealing a Dictation Line up to a mistake", () => {
  it("shows the words before and at the mistake, and masks each later letter", () => {
    expect(revealDictationLine("Good morning, Anna. It's late!", { from: 1, to: 2 })).toEqual([
      { text: "Good ", part: "shown" },
      { text: "morning", part: "answer" },
      { text: ", ", part: "shown" },
      { text: "****", part: "masked" },
      { text: ". ", part: "shown" },
      { text: "***", part: "masked" },
      { text: " ", part: "shown" },
      { text: "****", part: "masked" },
      { text: "!", part: "shown" },
    ]);
  });

  it("shows several words of the answer together", () => {
    expect(revealDictationLine("We worked all day.", { from: 2, to: 4 })).toEqual([
      { text: "We worked ", part: "shown" },
      { text: "all day", part: "answer" },
      { text: ".", part: "shown" },
    ]);
  });

  it("masks the parts of a hyphenated word apart", () => {
    expect(revealDictationLine("A well-known song", { from: 0, to: 1 })).toEqual([
      { text: "A", part: "answer" },
      { text: " ", part: "shown" },
      { text: "****", part: "masked" },
      { text: "-", part: "shown" },
      { text: "*****", part: "masked" },
      { text: " ", part: "shown" },
      { text: "****", part: "masked" },
    ]);
  });

  it("answers an extra word with nothing, masking from there", () => {
    expect(revealDictationLine("Good morning.", { from: 1, to: 1 })).toEqual([
      { text: "Good ", part: "shown" },
      { text: "*******", part: "masked" },
      { text: ".", part: "shown" },
    ]);
  });
});

describe("Finding the repeated lines of a song", () => {
  it("marks a line whose words are those of an earlier line, whatever their case, punctuation and spaces", () => {
    expect(
      repeatedLines(["Hello, it's me", "I was wondering", "hello  its ME!", "Hello it's you", "I was wondering..."]),
    ).toEqual([false, false, true, false, true]);
  });

  it("marks no line of lyrics that are never sung again", () => {
    expect(repeatedLines(["Yesterday", "All my troubles seemed so far away"])).toEqual([false, false]);
  });
});
