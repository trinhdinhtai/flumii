import { describe, expect, it } from "vitest";
import { buildLesson, makeDraft, type Draft, type KnownPronunciations } from "./draft";
import type { SourceLesson } from "./source";

const ref = { collection: "toeic", slug: "practice-9-conversation-1" };

const source: SourceLesson = {
  id: 1,
  name: "Conversation 1",
  levelName: "B1",
  challenges: [
    { position: 1, content: "Have you checked your email? ", solution: [["Have"], ["you"], ["checked"], ["your"], ["email?"]], audioSrc: "x" },
    { position: 2, content: "It's £120 for two days.", solution: [["It's", "It is"], ["£120", "120 pounds"], ["two", "2"]], audioSrc: "x" },
  ],
};

const known: KnownPronunciations = new Map([
  ["have", { uk: "hæv", us: "hæv" }],
  ["you", { uk: "juː", us: "juː" }],
  ["your", { uk: "jɔː", us: "jʊr" }],
  ["its", { uk: "ɪts", us: "ɪts" }],
  ["for", { uk: "fɔː", us: "fɔːr" }],
  ["two", { uk: "tuː", us: "tuː" }],
]);

function filled(draft: Draft): Draft {
  return {
    ...draft,
    title: "Đề luyện 9 - Hội thoại 1",
    description: "Hỏi về email.",
    lines: draft.lines.map((line, i) => ({ ...line, speaker: `Người nói ${i + 1}`, vietnamese: `Câu ${i + 1}` })),
    pronunciations: Object.fromEntries(Object.keys(draft.pronunciations).map((w) => [w, { uk: `/${w}/`, us: `/${w}/` }])),
  };
}

describe("makeDraft", () => {
  const draft = makeDraft(source, known, new Map([[1, 110.4], [2, 212]]));

  it("guesses each line's voice from its pitch", () => {
    expect(draft.lines.map(({ pitch, voice }) => [pitch, voice])).toEqual([[110, "male"], [212, "female"]]);
  });

  it("asks only for the IPA of words no lesson has, leaving out numbers", () => {
    expect(Object.keys(draft.pronunciations)).toEqual(["checked", "email", "days"]);
  });

  it("brings the source's alternatives in as Accepted Spellings", () => {
    expect(draft.lines[1]!.acceptedSpellings).toEqual([
      { phrase: "It's", spelling: "It is" },
      { phrase: "£120", spelling: "120 pounds" },
      { phrase: "two", spelling: "2" },
    ]);
  });
});

describe("buildLesson", () => {
  const draft = makeDraft(source, known, new Map());

  it("lists what is missing in a draft not filled in", () => {
    const { lesson, problems } = buildLesson(draft, known, ref);
    expect(lesson).toBeNull();
    expect(problems).toEqual(
      expect.arrayContaining([
        "title: blank",
        "line 1: no speaker",
        'line 1: voice must be "male" or "female"',
        "line 2: no Vietnamese",
        'line 1: no IPA for "checked"',
      ]),
    );
  });

  it("refuses an accepted spelling whose phrase is not in the line", () => {
    const wrong = filled({ ...draft, lines: draft.lines.map((l) => ({ ...l, voice: "male" })) });
    wrong.lines[1]!.acceptedSpellings = [{ phrase: "World War II", spelling: "2" }];
    expect(buildLesson(wrong, known, ref).problems).toEqual(['line 2: the accepted spelling\'s phrase "World War II" is not in the line']);
  });

  it("makes a Dictation Lesson file of a filled-in draft", () => {
    const { lesson, problems } = buildLesson(filled({ ...draft, lines: draft.lines.map((l) => ({ ...l, voice: "female" })) }), known, ref);
    expect(problems).toEqual([]);
    expect(lesson).toEqual({
      collection: "toeic",
      title: "Đề luyện 9 - Hội thoại 1",
      description: "Hỏi về email.",
      level: "B1",
      lines: [
        {
          speaker: "Người nói 1",
          voice: "female",
          english: "Have you checked your email?",
          vietnamese: "Câu 1",
          audio: "dictation/toeic/practice-9-conversation-1/01.mp3",
          pronunciations: [
            { word: "Have", uk: "hæv", us: "hæv" },
            { word: "you", uk: "juː", us: "juː" },
            { word: "checked", uk: "/checked/", us: "/checked/" },
            { word: "your", uk: "jɔː", us: "jʊr" },
            { word: "email", uk: "/email/", us: "/email/" },
          ],
        },
        expect.objectContaining({
          english: "It's £120 for two days.",
          audio: "dictation/toeic/practice-9-conversation-1/02.mp3",
          acceptedSpellings: expect.any(Array),
          pronunciations: [
            { word: "It's", uk: "ɪts", us: "ɪts" },
            { word: "for", uk: "fɔː", us: "fɔːr" },
            { word: "two", uk: "tuː", us: "tuː" },
            { word: "days", uk: "/days/", us: "/days/" },
          ],
        }),
      ],
    });
  });
});
