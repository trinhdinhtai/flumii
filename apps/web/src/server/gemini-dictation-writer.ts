import "server-only";
import { GoogleGenAI } from "@google/genai";
import {
  DICTATION_LINES,
  DICTATION_VOICES,
  NARRATOR,
  type DictationBrief,
  type DictationStyle,
  type DictationWriter,
  type WrittenDictationLesson,
  type WrittenDictationLine,
} from "@flumii/core";
import { GEMINI_PRICE } from "./gemini";
import { askGeminiJson } from "./gemini-json";

/**
 * Rough token counts behind the estimate. They are guesses: compare them
 * with the real cost shown after a few runs and adjust.
 */
const ESTIMATE = {
  planInput: 1_000,
  planOutputPerScenario: 40,
  writeInput: 1_000,
  /** One line with its speaker, voice, Vietnamese, spellings, the IPA of its words and the JSON around them. */
  outputPerLine: 280,
  /** What the model spends thinking before it answers. */
  thinking: 1_000,
};

const SYSTEM = `You write English listening lessons for Vietnamese learners. A learner hears each line once or a few times, then types exactly what they heard.
Write for the ear, not the eye: natural spoken English with everyday contractions ("I'm", "don't"), no lists, symbols, URLs, abbreviations or numbers written as digits that a voice would read oddly, and nothing a listener could not spell from hearing it. Use only common names spelled the way they sound, such as Tom, Anna or Ben, since the learner gets no help with names.
Each line is one short sentence a speaker says in one breath. The English is correct and fits the CEFR level asked for.
The Vietnamese is how a Vietnamese person would naturally say the same line, not word for word.
Everything is newly written: never copy or adapt real exam questions, recordings or published texts.`;

/** What each style of Dictation Collection's lessons are like. */
const STYLE_GUIDE: Record<DictationStyle, string> = {
  conversation:
    "Each lesson is an everyday conversation between exactly two people with different names, one speaking in a female voice and one in a male voice, taking turns.",
  story:
    `Each lesson is a short story told by one narrator; use the speaker "${NARRATOR}" for every line. A character may speak in a line of the narration.`,
  toeic:
    "Each lesson imitates a TOEIC listening task, newly written: a workplace conversation between two people, or a short talk such as an announcement, voicemail or tour by one speaker. Never copy a real TOEIC question.",
  "kids-story":
    `Each lesson is a short, gentle story for children, told by one narrator with simple words and a clear happy ending; use the speaker "${NARRATOR}" for every line. A character may speak in a line of the narration.`,
  ielts:
    "Each lesson imitates an IELTS listening section, newly written: an everyday conversation, a talk on a social topic, or an academic discussion or lecture. Never copy a real IELTS recording.",
  toefl:
    "Each lesson imitates a TOEFL listening task, newly written: a campus conversation between a student and a professor or staff member, or part of an academic lecture by one speaker. Never copy a real TOEFL recording.",
  oet:
    "Each lesson imitates an OET listening task, newly written: a consultation between a health professional and a patient, or a short talk on a health topic by one speaker. Use common medical words a patient or nurse would hear; no drug brand names.",
  video:
    "Each lesson sounds like the speech of a short online video on an everyday topic, such as a vlog, a cooking clip or a how-to, newly written: one speaker talking to the camera, or two talking together.",
  news:
    "Each lesson is a short news report read by one news presenter, newly written about an invented, harmless event: no real people, places in the news or current events.",
  ted:
    "Each lesson is part of a short inspiring talk in the style of a TED talk, newly written: one speaker sharing an idea or a personal story with an audience. Never copy or adapt a real talk.",
  ipa:
    "Each lesson trains the ear on English sounds Vietnamese learners often confuse, such as ship and sheep, or the final sounds of words like rice and rise: natural sentences that put such words side by side. One speaker, or two in a conversation.",
  numbers:
    "Each lesson trains the ear on numbers, unlike the general rule: prices, times, dates, phone numbers, ages and amounts in everyday situations, one speaker or two. Write each number as people write it, in digits, such as 15, $3.50, 7:45 or 0912 345 678, so that it is read aloud clearly, and add an accepted spelling with the number in words, such as fifteen.",
  spelling:
    "Each lesson trains the ear on spelling, unlike the general rule: people give a name, an email or an address and spell the harder words of it letter by letter, written as capital letters joined by hyphens, such as \"My surname is Nguyen, N-G-U-Y-E-N.\" The name may be uncommon, since it is spelled out. One speaker, or two in a conversation.",
  other:
    "Write lessons that fit the collection's name. Use one speaker for a talk or story and two for a conversation.",
};

function describe(brief: DictationBrief): string {
  return `CEFR level: ${brief.level}. Collection: ${brief.collection}.\n${STYLE_GUIDE[brief.style]}`;
}

const LINE_SCHEMA = {
  type: "object",
  properties: {
    speaker: { type: "string" },
    voice: { type: "string", enum: [...DICTATION_VOICES] },
    english: { type: "string" },
    vietnamese: { type: "string" },
    acceptedSpellings: {
      type: "array",
      items: {
        type: "object",
        properties: { phrase: { type: "string" }, spelling: { type: "string" } },
        required: ["phrase", "spelling"],
      },
    },
    pronunciations: {
      type: "array",
      items: {
        type: "object",
        properties: { word: { type: "string" }, uk: { type: "string" }, us: { type: "string" } },
        required: ["word", "uk", "us"],
      },
    },
  },
  required: ["speaker", "voice", "english", "vietnamese", "acceptedSpellings", "pronunciations"],
};

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function isLine(value: unknown): value is WrittenDictationLine {
  const line = value as WrittenDictationLine | null;
  return (
    typeof line?.speaker === "string" &&
    DICTATION_VOICES.includes(line.voice) &&
    typeof line.english === "string" &&
    typeof line.vietnamese === "string" &&
    Array.isArray(line.acceptedSpellings) &&
    line.acceptedSpellings.every(
      (s) => typeof s?.phrase === "string" && typeof s?.spelling === "string",
    ) &&
    (line.pronunciations === undefined ||
      (Array.isArray(line.pronunciations) &&
        line.pronunciations.every(
          (p) => typeof p?.word === "string" && typeof p?.uk === "string" && typeof p?.us === "string",
        )))
  );
}

/** A DictationWriter backed by Gemini through the Gemini API. */
export function createGeminiDictationWriter(apiKey: string): DictationWriter {
  const ai = new GoogleGenAI({ apiKey });

  return {
    estimateCost(_brief, count) {
      const input = ESTIMATE.planInput + count * ESTIMATE.writeInput;
      const output =
        ESTIMATE.thinking +
        count * ESTIMATE.planOutputPerScenario +
        count * (ESTIMATE.thinking + DICTATION_LINES.max * ESTIMATE.outputPerLine);
      return (input * GEMINI_PRICE.input + output * GEMINI_PRICE.output) / 1e6;
    },

    planScenarios(brief) {
      const avoid = brief.avoid.length
        ? `\nThe collection already has lessons with these titles; choose situations clearly different from all of them:\n${brief.avoid.map((a) => `- ${a}`).join("\n")}`
        : "";
      return askGeminiJson(ai, {
        system: SYSTEM,
        prompt: `${describe(brief)}
List ${brief.count} different situations for lessons in this collection. Each is one short line in Vietnamese that could be the lesson's title, for example "Hỏi đường đến ga tàu". Make them differ in place, people and purpose.${avoid}`,
        schema: {
          type: "object",
          properties: {
            scenarios: {
              type: "array",
              items: { type: "string" },
              minItems: brief.count,
              maxItems: brief.count,
            },
          },
          required: ["scenarios"],
        },
        read: (json) => {
          const scenarios = (json as { scenarios?: unknown } | null)?.scenarios;
          return isStrings(scenarios) ? scenarios : null;
        },
        fallback: [],
      });
    },

    writeLesson(brief) {
      return askGeminiJson<WrittenDictationLesson>(ai, {
        system: SYSTEM,
        prompt: `${describe(brief)}
Situation: ${brief.scenario}
Write one lesson for this situation in ${brief.lines.min} to ${brief.lines.max} lines. Every line has ${brief.words.min} to ${brief.words.max} English words.
For each line give:
- speaker: the name of who says it, the same name every time that person speaks;
- voice: "female" or "male", the same for a speaker throughout;
- english: the line;
- vietnamese: its translation;
- acceptedSpellings: other ways to write a run of words in the line that sound the same and are just as right, such as {"phrase": "colour", "spelling": "color"} or {"phrase": "ten", "spelling": "10"}. "phrase" is copied exactly from the line. Never give a different wording, such as "it is" for "it's".
- pronunciations: every word of the line in order, each once, as {"word": the word as written in the line, "uk": its IPA in a British accent, "us": its IPA in an American accent}, without slashes or brackets, such as {"word": "doesn't", "uk": "ˈdʌznt", "us": "ˈdʌzənt"}. Give the form the word has in the line, such as "snowed", and how it is said on its own.
Also give the lesson a short Vietnamese title.`,
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            lines: { type: "array", items: LINE_SCHEMA },
          },
          required: ["title", "lines"],
        },
        read: (json) => {
          const lesson = json as { title?: unknown; lines?: unknown } | null;
          return typeof lesson?.title === "string" &&
            Array.isArray(lesson.lines) &&
            lesson.lines.every(isLine)
            ? { title: lesson.title, lines: lesson.lines }
            : null;
        },
        fallback: { title: "", lines: [] },
      });
    },
  };
}
