import "server-only";
import { GoogleGenAI } from "@google/genai";
import {
  WRITING_TOPICS,
  type WritingPromptBrief,
  type WritingPromptWriter,
  type WritingTypeKey,
  type WrittenWritingPrompt,
} from "@flumii/core";
import { GEMINI_PRICE } from "./gemini";
import { askGeminiJson } from "./gemini-json";

/**
 * Rough token counts behind the estimate. They are guesses: compare them
 * with the real cost shown after a few runs and adjust.
 */
const ESTIMATE = {
  input: 1_500,
  /** One prompt with its translation, ideas, useful words and the JSON around them. */
  outputPerPrompt: 350,
  /** What the model spends thinking before it answers. */
  thinking: 1_500,
};

const SYSTEM = `You write writing tasks for Vietnamese learners of English. A learner reads a task, then writes their answer in English, and an AI tutor comments on it.
Each task is clear about what to write and fits the CEFR level asked for: simple everyday words for A1–A2, more abstract ideas from B2.
The Vietnamese is how a Vietnamese person would naturally say the task, not word for word.
Everything is newly written: never copy or adapt real exam questions or published texts.`;

/** What each Writing Type's tasks are like. */
const TYPE_GUIDE: Record<WritingTypeKey, string> = {
  "dich-cau":
    'Each task asks the learner to translate one or two Vietnamese sentences into English. "english" is "Translate into English:" followed by the Vietnamese sentences in quotes; "vietnamese" is "Dịch sang tiếng Anh:" followed by the same sentences. The sentences are everyday Vietnamese whose English uses grammar and words of the level.',
  "dich-doan":
    'Each task asks the learner to translate a short Vietnamese paragraph into English. "english" is "Translate into English:" followed by the Vietnamese paragraph in quotes; "vietnamese" is "Dịch sang tiếng Anh:" followed by the same paragraph. The paragraph is connected, natural Vietnamese whose English uses grammar and words of the level.',
  "toeic-writing":
    "Each task imitates TOEIC Writing, newly written: usually replying to a short workplace email, given in the task, by doing two or three things it asks, such as answering a question, giving information or making a request; from B2 it may instead ask for an opinion essay. Name the sender and situation so the learner knows how to open and close the email.",
  "ielts-writing":
    "Each task imitates IELTS Writing, newly written: at A1–B1 a short letter or a description of something familiar, as in General Training Task 1; from B2 an essay question as in Task 2, giving a view on an issue, discussing both sides, or explaining causes and solutions.",
};

function describe(brief: WritingPromptBrief): string {
  const topic = WRITING_TOPICS.find((t) => t.key === brief.topic)?.name ?? brief.topic;
  const idea = brief.idea ? `\nThe tasks are about this idea: ${brief.idea}` : "";
  return `CEFR level: ${brief.level}. Topic (in Vietnamese): ${topic}.\n${TYPE_GUIDE[brief.type]}${idea}`;
}

const PROMPT_SCHEMA = {
  type: "object",
  properties: {
    english: { type: "string" },
    vietnamese: { type: "string" },
    ideas: { type: "array", items: { type: "string" } },
    usefulWords: { type: "array", items: { type: "string" } },
  },
  required: ["english", "vietnamese", "ideas", "usefulWords"],
};

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

function isPrompt(value: unknown): value is WrittenWritingPrompt {
  const prompt = value as WrittenWritingPrompt | null;
  return (
    typeof prompt?.english === "string" &&
    typeof prompt.vietnamese === "string" &&
    isStrings(prompt.ideas) &&
    isStrings(prompt.usefulWords)
  );
}

/** A WritingPromptWriter backed by Gemini through the Gemini API. */
export function createGeminiWritingPromptWriter(apiKey: string): WritingPromptWriter {
  const ai = new GoogleGenAI({ apiKey });

  return {
    estimateCost(_brief, count) {
      const output = ESTIMATE.thinking + count * ESTIMATE.outputPerPrompt;
      return (ESTIMATE.input * GEMINI_PRICE.input + output * GEMINI_PRICE.output) / 1e6;
    },

    writePrompts(brief) {
      const avoid = brief.avoid.length
        ? `\nThere are already tasks like these; write tasks clearly different from all of them:\n${brief.avoid.map((a) => `- ${a}`).join("\n")}`
        : "";
      const hints = brief.hints
        ? `- ideas: two to four short ideas in Vietnamese the learner could write about, such as "Bạn đã đi đâu?";
- usefulWords: three to six English words or short phrases worth using in the answer.`
        : "- ideas and usefulWords: empty lists.";
      return askGeminiJson(ai, {
        system: SYSTEM,
        prompt: `${describe(brief)}
Write ${brief.count} different tasks. A good answer to each has ${brief.words.min} to ${brief.words.max} English words, so ask for no more than fits.
For each task give:
- english: the task in English;
- vietnamese: the same task in Vietnamese;
${hints}${avoid}`,
        schema: {
          type: "object",
          properties: {
            prompts: {
              type: "array",
              items: PROMPT_SCHEMA,
              minItems: brief.count,
              maxItems: brief.count,
            },
          },
          required: ["prompts"],
        },
        read: (json) => {
          const prompts = (json as { prompts?: unknown } | null)?.prompts;
          return Array.isArray(prompts) && prompts.every(isPrompt) ? prompts : null;
        },
        fallback: [],
      });
    },
  };
}
