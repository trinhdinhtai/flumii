import { AiNotConfiguredError, tryTwice } from "./ai-writing";
import { and, desc, eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import {
  checkPrompt,
  isWritingLevel,
  isWritingTopic,
  isWritingType,
  insertDraftWritingPrompts,
  type CheckedWritingPrompt,
  type WritingLevel,
  type WritingTopicKey,
  type WritingTypeKey,
} from "./writing-prompt";
import type {
  WritingPromptBrief,
  WritingPromptRequest,
  WritingPromptWriter,
  WrittenWritingPrompt,
} from "./writing-prompt-writer";

/** The most Writing Prompts one run may draft. */
export const MAX_WRITING_PROMPTS_PER_RUN = 10;

/** A request for `count` Writing Prompts of one Writing Type, level and topic. */
export type WritingPromptBatch = {
  type: WritingTypeKey;
  level: WritingLevel;
  topic: WritingTopicKey;
  count: number;
  /** What the prompts should be about; may be left out. */
  idea?: string;
};

export type WritingPromptBatchEstimate = {
  count: number;
  /** The word range every prompt drafted will suggest. */
  words: { min: number; max: number };
  costUsd: number;
};

/** What one run of generateWritingPrompts gave. */
export type WritingPromptDraftResult = {
  /** The new drafts' ids, in the order AI wrote them. */
  created: string[];
  /** What the AI calls cost, in USD. */
  costUsd: number;
};

/** Thrown when a run asks for fewer than one or more than MAX_WRITING_PROMPTS_PER_RUN Writing Prompts. */
export class WritingPromptCountError extends Error {
  constructor(count: number) {
    super(`A run drafts 1 to ${MAX_WRITING_PROMPTS_PER_RUN} Writing Prompts, not ${count}`);
    this.name = "WritingPromptCountError";
  }
}

/**
 * Thrown when AI failed or wrote something unusable twice, so no Writing
 * Prompt was drafted. `costUsd` is what the calls that answered cost.
 */
export class WritingPromptGenerationError extends Error {
  constructor(public readonly costUsd: number) {
    super("AI could not write the Writing Prompts");
    this.name = "WritingPromptGenerationError";
  }
}

/** The number of words a Learner's answer should have, by Writing Type and level. */
const SUGGESTED_WORDS: Record<WritingTypeKey, Record<WritingLevel, { min: number; max: number }>> = {
  // One or two sentences to translate.
  "dich-cau": {
    A1: { min: 5, max: 10 },
    A2: { min: 8, max: 15 },
    B1: { min: 10, max: 20 },
    B2: { min: 15, max: 30 },
    C1: { min: 20, max: 40 },
  },
  // A short paragraph to translate.
  "dich-doan": {
    A1: { min: 30, max: 50 },
    A2: { min: 40, max: 70 },
    B1: { min: 60, max: 100 },
    B2: { min: 80, max: 130 },
    C1: { min: 100, max: 160 },
  },
  "toeic-writing": {
    A1: { min: 30, max: 50 },
    A2: { min: 50, max: 80 },
    B1: { min: 80, max: 120 },
    B2: { min: 120, max: 175 },
    C1: { min: 150, max: 225 },
  },
  "ielts-writing": {
    A1: { min: 30, max: 50 },
    A2: { min: 50, max: 80 },
    B1: { min: 80, max: 150 },
    B2: { min: 150, max: 250 },
    C1: { min: 250, max: 320 },
  },
};

/** The word range a drafted Writing Prompt of `type` at `level` suggests. */
export function suggestedWords(type: WritingTypeKey, level: WritingLevel): { min: number; max: number } {
  return SUGGESTED_WORDS[type][level];
}

function requireWriter(writer: WritingPromptWriter | undefined): WritingPromptWriter {
  if (!writer) throw new AiNotConfiguredError();
  return writer;
}

/** The brief for `batch`, after checking its count. A blank idea is left out. */
function briefFor(batch: WritingPromptBatch): WritingPromptBrief {
  if (!Number.isInteger(batch.count) || batch.count < 1 || batch.count > MAX_WRITING_PROMPTS_PER_RUN) {
    throw new WritingPromptCountError(batch.count);
  }
  if (!isWritingType(batch.type)) throw new Error(`No Writing Type "${batch.type}"`);
  if (!isWritingLevel(batch.level)) throw new Error(`No writing level "${batch.level}"`);
  if (!isWritingTopic(batch.topic)) throw new Error(`No writing topic "${batch.topic}"`);
  const idea = tidyLine(batch.idea ?? "");
  return { type: batch.type, level: batch.level, topic: batch.topic, ...(idea && { idea }) };
}

/** Drafting Writing Prompts with AI, only for Operators. Reached through asOperator. */
export function writingPromptGeneration({ db, clock, writingPromptWriter }: CoreDeps) {
  return {
    /** Whether AI is set up to draft Writing Prompts. */
    canGenerateWritingPrompts: writingPromptWriter !== undefined,

    /**
     * What drafting `batch` is expected to cost and give, worked out
     * without calling AI.
     */
    async estimateWritingPromptBatch(batch: WritingPromptBatch): Promise<WritingPromptBatchEstimate> {
      const writer = requireWriter(writingPromptWriter);
      const brief = briefFor(batch);
      return {
        count: batch.count,
        words: suggestedWords(batch.type, batch.level),
        costUsd: writer.estimateCost(brief, batch.count),
      };
    },

    async generateWritingPrompts(batch: WritingPromptBatch): Promise<WritingPromptDraftResult> {
      const writer = requireWriter(writingPromptWriter);
      const brief = briefFor(batch);
      const request: WritingPromptRequest = {
        ...brief,
        count: batch.count,
        words: suggestedWords(batch.type, batch.level),
        hints: HINTED_LEVELS.includes(batch.level),
        avoid: await promptsLike(db, brief),
      };
      let costUsd = 0;
      const prompts = await tryTwice(
        async () => {
          const written = await writer.writePrompts(request);
          costUsd += written.costUsd;
          return written.result;
        },
        (written) => checkedPrompts(written, request),
      );
      if (!prompts) throw new WritingPromptGenerationError(costUsd);
      const created = await insertDraftWritingPrompts(db, clock.now(), prompts, "ai");
      return { created, costUsd: Math.round(costUsd * 1e6) / 1e6 };
    },
  };
}

/** The levels whose Writing Prompts come with ideas and useful words. */
const HINTED_LEVELS: readonly WritingLevel[] = ["A1", "A2", "B1"];

/**
 * The first `count` prompts AI wrote for `request`, tidied and given its
 * word range, or null when there are fewer, one is blank or, with `hints`,
 * one has no ideas or no useful words.
 */
function checkedPrompts(
  written: WrittenWritingPrompt[],
  { type, level, topic, count, words, hints }: WritingPromptRequest,
): CheckedWritingPrompt[] | null {
  if (written.length < count) return null;
  const prompts: CheckedWritingPrompt[] = [];
  for (const prompt of written.slice(0, count)) {
    let checked: CheckedWritingPrompt;
    try {
      checked = checkPrompt({
        type,
        level,
        topic,
        english: prompt.english ?? "",
        vietnamese: prompt.vietnamese ?? "",
        minWords: words.min,
        maxWords: words.max,
        ideas: prompt.ideas ?? [],
        usefulWords: prompt.usefulWords ?? [],
      });
    } catch {
      return null;
    }
    if (hints && (checked.ideas.length === 0 || checked.usefulWords.length === 0)) return null;
    prompts.push(checked);
  }
  return prompts;
}

/** How many of the newest Writing Prompts like the ones to be drafted AI is told to avoid. */
const AVOIDED_PROMPTS = 50;

/**
 * The English of the newest Writing Prompts of the brief's Writing Type,
 * level and topic, in every state, so new ones ask for something else.
 */
async function promptsLike(db: Db, brief: WritingPromptBrief): Promise<string[]> {
  const rows = await db
    .select({ english: schema.writingPrompt.english })
    .from(schema.writingPrompt)
    .where(
      and(
        eq(schema.writingPrompt.type, brief.type),
        eq(schema.writingPrompt.level, brief.level),
        eq(schema.writingPrompt.topic, brief.topic),
      ),
    )
    .orderBy(desc(schema.writingPrompt.createdAt))
    .limit(AVOIDED_PROMPTS);
  return rows.map((row) => row.english);
}
