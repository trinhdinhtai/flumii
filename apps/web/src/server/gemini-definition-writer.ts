/**
 * Definitions written by Gemini, one call at a time or through its Batch
 * API. Used by scripts, so it does not import "server-only"; only server
 * code may import it.
 */
import {
  GoogleGenAI,
  JobState,
  ThinkingLevel,
  Type,
  type GenerateContentResponse,
} from "@google/genai";
import {
  DEFINITION_MAX_LENGTH,
  type DefinitionAnswer,
  type DefinitionRequest,
  type DefinitionWriter,
  type Written,
} from "@flumii/core";
import { GEMINI_BATCH_DISCOUNT, GEMINI_MODEL, geminiCost } from "./gemini";

/** One call should never take longer than this. */
const TIMEOUT_MS = 120_000;

const SYSTEM = `You write learner's-dictionary definitions for Vietnamese people learning English (CEFR A1 to C1, TOEIC and IELTS).
For each word you get its part of speech, its Vietnamese meaning and an example sentence. Together they say which sense of the word is meant: define that sense only, even when the word has a more common one (if "bank" (n) means "bờ sông", define the side of a river, not the place for money).
The English definition is one sentence in the style of a learner's dictionary: simple, common words, easier than the word itself, without repeating the word or its family. Fit the part of speech: a noun is defined as a noun phrase ("a person who..."), a verb starts with "to" or a verb phrase, an adjective as "having..." or "describes...". No full stop at the end.
The Vietnamese is a close, natural translation of that English definition, not the short Vietnamese meaning again.
Keep each under 150 characters; never more than ${DEFINITION_MAX_LENGTH}.`;

/**
 * The shape of the answer. Given as responseSchema rather than
 * responseJsonSchema, which the Batch API ignores.
 */
const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    definitions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          key: { type: Type.STRING },
          definition: { type: Type.STRING },
          definitionTranslation: { type: Type.STRING },
        },
        required: ["key", "definition", "definitionTranslation"],
      },
    },
  },
  required: ["definitions"],
};

function isAnswer(value: unknown): value is DefinitionAnswer {
  const a = value as DefinitionAnswer | null;
  return (
    typeof a?.key === "string" &&
    typeof a.definition === "string" &&
    typeof a.definitionTranslation === "string"
  );
}

/** What Gemini is asked for the Definitions of `requests`, by their keys. */
function definitionRequest(requests: DefinitionRequest[]) {
  const words = requests.map(({ key, term, partOfSpeech, meaning, example }) => ({
    key,
    word: term,
    partOfSpeech,
    vietnameseMeaning: meaning,
    example,
  }));
  return {
    contents: `Write the English definition and its Vietnamese translation for each of these ${words.length} words. Answer for every key, once.\n${JSON.stringify(words, null, 1)}`,
    config: {
      systemInstruction: SYSTEM,
      responseMimeType: "application/json",
      responseSchema: SCHEMA,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  };
}

/**
 * The answers in a Gemini response, and what it cost at `discount` off. An
 * answer that is not the asked shape still cost money, so it comes back as
 * no answers with its cost; the caller reports each Word as unanswered.
 */
function readAnswers(response: GenerateContentResponse, discount = 0): Written<DefinitionAnswer[]> {
  // Read the parts directly: a batch's responses are plain JSON, without the text getter.
  const text = (response.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
  let definitions: unknown = null;
  try {
    definitions = (JSON.parse(text) as { definitions?: unknown }).definitions;
  } catch {
    // Read as no answers below.
  }
  return {
    result: Array.isArray(definitions) ? definitions.filter(isAnswer) : [],
    costUsd: geminiCost(response.usageMetadata ?? {}) * (1 - discount),
  };
}

export function createGeminiDefinitionWriter(apiKey: string): DefinitionWriter {
  const ai = new GoogleGenAI({ apiKey });
  return {
    /** Asks for every Definition of `requests` in one call. */
    async writeDefinitions(requests) {
      const { contents, config } = definitionRequest(requests);
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: { ...config, httpOptions: { timeout: TIMEOUT_MS } },
      });
      return readAnswers(response);
    },
  };
}

/** How far along a batch job is, and its answers once it is done. */
export type DefinitionBatchJob =
  | { done: false; state: string }
  | {
      done: true;
      state: string;
      /** For each batch sent, in order: its answers, or why the AI failed on it. */
      results: (Written<DefinitionAnswer[]> | { error: string })[];
    };

/**
 * Asks Gemini for Definitions through its Batch API: every batch in one job,
 * answered later, usually within minutes and at most a day, at half the
 * price of asking one batch at a time.
 */
export function createGeminiDefinitionBatches(apiKey: string) {
  const ai = new GoogleGenAI({ apiKey });
  return {
    /** Sends `batches`, each asked about as askedAbout gives it, and gives the job's name. */
    async submit(batches: DefinitionRequest[][]): Promise<string> {
      const job = await ai.batches.create({
        model: GEMINI_MODEL,
        src: batches.map(definitionRequest),
        config: { displayName: `definitions-${new Date().toISOString()}` },
      });
      if (!job.name) throw new Error("Gemini gave the batch job no name");
      return job.name;
    },

    /** The state of the job `name`, with its answers once it has ended. */
    async collect(name: string): Promise<DefinitionBatchJob> {
      const job = await ai.batches.get({ name });
      const state = job.state ?? "unknown";
      if (!DONE.has(state)) return { done: false, state };
      const responses = job.dest?.inlinedResponses ?? [];
      return {
        done: true,
        state,
        results: responses.map((r) =>
          r.response
            ? readAnswers(r.response, GEMINI_BATCH_DISCOUNT)
            : { error: r.error?.message ?? "no response" },
        ),
      };
    },
  };
}

/** The states in which a batch job has ended, for better or worse. */
const DONE = new Set<string>([
  JobState.JOB_STATE_SUCCEEDED,
  JobState.JOB_STATE_PARTIALLY_SUCCEEDED,
  JobState.JOB_STATE_FAILED,
  JobState.JOB_STATE_CANCELLED,
  JobState.JOB_STATE_EXPIRED,
]);
