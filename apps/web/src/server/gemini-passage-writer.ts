import "server-only";
import { GoogleGenAI } from "@google/genai";
import {
  SENTENCES_BY_LENGTH,
  type PassageBrief,
  type PassageWriter,
  type SentencePair,
  type Written,
} from "@flumii/core";
import { GEMINI_PRICE } from "./gemini";
import { askGeminiJson } from "./gemini-json";

/**
 * Rough token counts behind the estimate. They are guesses: compare them
 * with the real cost shown after a few runs and adjust.
 */
const ESTIMATE = {
  planInput: 1_000,
  planOutputPerScenario: 60,
  writeInput: 700,
  /** One English Sentence, its Vietnamese and the JSON around them. */
  outputPerPair: 90,
  /** What the model spends thinking before it answers. */
  thinking: 800,
};

/** About how many English words a Passage of each length has (GLOSSARY.md). */
const WORDS_BY_LENGTH = { short: 80, medium: 180, long: 350 };

const SYSTEM = `You write short bilingual texts for Vietnamese office workers learning English.
Every text is about everyday work in a Vietnamese company or one working with foreign partners: emails, chat messages, meeting notes, announcements, short reports, conversations.
The English is natural and correct, and fits the CEFR level asked for: vocabulary and grammar a learner at that level can read.
The Vietnamese is how a Vietnamese office worker would really say or write the same thing: natural, not word-for-word. Use Vietnamese words where they are usual ("cuộc họp", "hạn chót"), but keep English loanwords that offices use as they are ("email", "deadline", "KPI") when a Vietnamese word would sound stiff.`;

function describe(brief: PassageBrief): string {
  return `CEFR level: ${brief.level}. Topic: ${brief.topic}.`;
}

/** A PassageWriter backed by Gemini through the Gemini API. */
export function createGeminiPassageWriter(apiKey: string): PassageWriter {
  const ai = new GoogleGenAI({ apiKey });

  /** Asks Gemini for a list; an answer of the wrong shape is an empty one. */
  const ask = <T>(
    prompt: string,
    schema: object,
    read: (json: unknown) => T[] | null,
  ): Promise<Written<T[]>> =>
    askGeminiJson(ai, { system: SYSTEM, prompt, schema, read, fallback: [] });

  return {
    estimateCost(brief, count) {
      const pairs = SENTENCES_BY_LENGTH[brief.length].max;
      const input = ESTIMATE.planInput + count * ESTIMATE.writeInput;
      const output =
        ESTIMATE.thinking +
        count * ESTIMATE.planOutputPerScenario +
        count * (ESTIMATE.thinking + pairs * ESTIMATE.outputPerPair);
      return (input * GEMINI_PRICE.input + output * GEMINI_PRICE.output) / 1e6;
    },

    planScenarios(brief) {
      const avoid = brief.avoid.length
        ? `\nThere are already texts that begin like this; choose situations clearly different from them:\n${brief.avoid.map((a) => `- ${a}`).join("\n")}`
        : "";
      return ask(
        `${describe(brief)}
List ${brief.count} different situations for ${brief.length} texts on this topic. Each is one short English line naming who writes to whom and why, for example "A team lead emails the team to move Friday's meeting to Monday". Make them differ in kind of text, people and purpose.${avoid}`,
        {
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
        (json) => {
          const scenarios = (json as { scenarios?: unknown } | null)
            ?.scenarios;
          return Array.isArray(scenarios) &&
            scenarios.every((s) => typeof s === "string")
            ? scenarios
            : null;
        },
      );
    },

    writePassage(brief) {
      return ask(
        `${describe(brief)}
Situation: ${brief.scenario}
Write one text for this situation in ${brief.sentences.min} to ${brief.sentences.max} English sentences, about ${WORDS_BY_LENGTH[brief.length]} words in all, with its Vietnamese translation. Give it as pairs in order: each pair is one English sentence and the Vietnamese that translates exactly that sentence, so the pairs line up one to one. Do not add a title or anything outside the text.`,
        {
          type: "object",
          properties: {
            sentences: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  english: { type: "string" },
                  vietnamese: { type: "string" },
                },
                required: ["english", "vietnamese"],
              },
            },
          },
          required: ["sentences"],
        },
        (json) => {
          const sentences = (json as { sentences?: unknown } | null)
            ?.sentences;
          const isPair = (p: unknown): p is SentencePair =>
            typeof (p as SentencePair)?.english === "string" &&
            typeof (p as SentencePair)?.vietnamese === "string";
          return Array.isArray(sentences) && sentences.every(isPair)
            ? sentences
            : null;
        },
      );
    },
  };
}
