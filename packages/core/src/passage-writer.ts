import type { Length, Level } from "./passage";

/** One English–Vietnamese Sentence pair, as written by AI. */
export type SentencePair = { english: string; vietnamese: string };

/** What a Passage to be written should be. */
export type PassageBrief = {
  level: Level;
  length: Length;
  /** The Topic's name. */
  topic: string;
};

/** The result of one AI call and what it cost, in USD. */
export type Written<T> = { result: T; costUsd: number };

/**
 * Writes bilingual Passages with AI. The core decides how many, checks what
 * comes back and retries; the writer only talks to the AI.
 */
export type PassageWriter = {
  /** The expected cost in USD of writing `count` Passages, without AI. */
  estimateCost(brief: PassageBrief, count: number): number;

  /**
   * `count` different situations a Passage could describe, none like the
   * opening Sentences in `avoid`.
   */
  planScenarios(
    brief: PassageBrief & { count: number; avoid: string[] },
  ): Promise<Written<string[]>>;

  /** A Passage about `scenario`, with `sentences.min` to `max` pairs. */
  writePassage(
    brief: PassageBrief & {
      scenario: string;
      sentences: { min: number; max: number };
    },
  ): Promise<Written<SentencePair[]>>;
};
