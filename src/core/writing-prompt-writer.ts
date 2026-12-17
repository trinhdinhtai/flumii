import type { Written } from "./passage-writer";
import type { WritingLevel, WritingTopicKey, WritingTypeKey } from "./writing-prompt";

/** What the Writing Prompts to be written should be. */
export type WritingPromptBrief = {
  type: WritingTypeKey;
  level: WritingLevel;
  topic: WritingTopicKey;
  /** What the Operator would like the prompts to be about, if they said. */
  idea?: string;
};

/**
 * What one call asks AI for: `count` different Writing Prompts, each to be
 * answered in `words.min` to `max` English words, none like the prompts in
 * `avoid`. With `hints`, each has a few ideas and useful words.
 */
export type WritingPromptRequest = WritingPromptBrief & {
  count: number;
  words: { min: number; max: number };
  hints: boolean;
  avoid: string[];
};

/** A Writing Prompt as written by AI. */
export type WrittenWritingPrompt = {
  english: string;
  vietnamese: string;
  /** A few ideas to write about, in Vietnamese. */
  ideas: string[];
  /** A few English words worth using. */
  usefulWords: string[];
};

/**
 * Writes Writing Prompts with AI. The core decides how many and how long a
 * Learner's answer should be, checks what comes back and retries; the
 * writer only talks to the AI.
 */
export type WritingPromptWriter = {
  /** The expected cost in USD of writing `count` Writing Prompts, without AI. */
  estimateCost(brief: WritingPromptBrief, count: number): number;

  /** The Writing Prompts `request` asks for. */
  writePrompts(request: WritingPromptRequest): Promise<Written<WrittenWritingPrompt[]>>;
};
