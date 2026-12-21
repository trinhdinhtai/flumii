import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { countWords } from "./word-count";
import type {
  WritingLevel,
  WritingPrompt,
  WritingPromptSummary,
  WritingTopicKey,
  WritingTypeKey,
} from "./writing-prompt";

/**
 * Where a Learner is with a Writing Prompt: no Writing for it yet, or a
 * Writing in progress.
 */
export type WritingStatus = "not-started" | "writing";

/** A published Writing Prompt as a Learner picks one to write. */
export type WritingPromptToWrite = Omit<WritingPromptSummary, "state"> & {
  /** The prompt in Vietnamese, to help pick one. */
  vietnamese: string;
  status: WritingStatus;
  /** How many words the Learner's Writing in progress has; 0 without one. */
  words: number;
  /** When the Writing in progress was last saved; null without one. */
  savedAt: Date | null;
};

/** Which Writing Prompts to list; a missing field matches any value. */
export type WritingPromptsToWriteFilter = {
  level?: WritingLevel;
  type?: WritingTypeKey;
};

/** A Writing Prompt opened to write to, with the Learner's Writing in progress. */
export type OpenedWritingPrompt = Omit<WritingPrompt, "state"> & {
  /** What the Learner wrote and has not submitted; "" before they write. */
  draft: string;
};

/**
 * A Dịch câu prompt as a Learner translates it: the Vietnamese sentence and
 * their translation in progress. Its English, the reference answer, is left
 * out so it never reaches the page while they write.
 */
export type WritingSentence = Pick<
  WritingPrompt,
  "id" | "level" | "topic" | "vietnamese" | "minWords" | "maxWords" | "ideas" | "usefulWords"
> & {
  /** What the Learner wrote and has not submitted; "" before they write. */
  draft: string;
};

/** Which sentences to translate: a topic's, at one level or all. */
export type WritingSentencesFilter = {
  topic: WritingTopicKey;
  level?: WritingLevel;
};

/** How many random sentences to give, and at which level or all. */
export type RandomWritingSentencesFilter = {
  count: number;
  level?: WritingLevel;
};

/** Thrown when a Learner may not write to a Writing Prompt: there is none, or it is not published. */
export class WritingPromptNotFoundError extends Error {
  constructor() {
    super("No published Writing Prompt to write to");
    this.name = "WritingPromptNotFoundError";
  }
}

/**
 * The most characters a Writing may have: far more than twice the longest
 * suggested word range, so only keeps the database from being filled.
 */
export const MAX_WRITING_LENGTH = 10_000;

/** Thrown when a Writing is longer than MAX_WRITING_LENGTH, so it is not kept. */
export class WritingTooLongError extends Error {
  constructor() {
    super(`A Writing may have at most ${MAX_WRITING_LENGTH} characters`);
    this.name = "WritingTooLongError";
  }
}

/** A published Dịch câu prompt. */
function sentenceToWrite() {
  return and(eq(schema.writingPrompt.state, "published"), eq(schema.writingPrompt.type, "dich-cau"));
}

/** A sentence's row with "" for a Writing not started. */
function withDraft<T extends { draft: string | null }>(row: T): T & { draft: string } {
  return { ...row, draft: row.draft ?? "" };
}

export function writings({ db, clock }: CoreDeps) {
  /** The Learner's Writing in progress for `promptId`. */
  const inProgress = (learnerId: string, promptId: string | typeof schema.writingPrompt.id) =>
    and(
      eq(schema.writing.learnerId, learnerId),
      eq(schema.writing.promptId, promptId),
      isNull(schema.writing.completedAt),
    );

  /** A Dịch câu prompt's fields as a Learner translates it, with their Writing in progress. */
  function selectSentences(learnerId: string) {
    const prompt = schema.writingPrompt;
    return db
      .select({
        id: prompt.id,
        level: prompt.level,
        topic: prompt.topic,
        vietnamese: prompt.vietnamese,
        minWords: prompt.minWords,
        maxWords: prompt.maxWords,
        ideas: prompt.ideas,
        usefulWords: prompt.usefulWords,
        draft: schema.writing.draft,
      })
      .from(prompt)
      .leftJoin(schema.writing, inProgress(learnerId, prompt.id))
      .$dynamic();
  }

  return {
    /**
     * The published Writing Prompts matching the filter, by level, then
     * oldest first, each with where the Learner is with it.
     */
    async writingPromptsToWrite(
      learnerId: string,
      filter: WritingPromptsToWriteFilter,
    ): Promise<WritingPromptToWrite[]> {
      const prompt = schema.writingPrompt;
      const rows = await db
        .select({
          id: prompt.id,
          level: prompt.level,
          type: prompt.type,
          topic: prompt.topic,
          english: prompt.english,
          vietnamese: prompt.vietnamese,
          minWords: prompt.minWords,
          maxWords: prompt.maxWords,
          draft: schema.writing.draft,
          savedAt: schema.writing.savedAt,
        })
        .from(prompt)
        .leftJoin(schema.writing, inProgress(learnerId, prompt.id))
        .where(
          and(
            eq(prompt.state, "published"),
            filter.level ? eq(prompt.level, filter.level) : undefined,
            filter.type ? eq(prompt.type, filter.type) : undefined,
          ),
        )
        .orderBy(asc(prompt.level), asc(prompt.position));
      return rows.map(({ draft, ...row }) => ({
        ...row,
        status: draft === null ? "not-started" : "writing",
        words: draft === null ? 0 : countWords(draft),
      }));
    },

    /**
     * The Writing Prompt `promptId` with the Learner's Writing in progress
     * for it. Null when it is not published, unless the Learner already
     * has a Writing in progress for it.
     */
    async openWritingPrompt(learnerId: string, promptId: string): Promise<OpenedWritingPrompt | null> {
      const prompt = schema.writingPrompt;
      const [row] = await db
        .select({
          id: prompt.id,
          level: prompt.level,
          type: prompt.type,
          topic: prompt.topic,
          english: prompt.english,
          vietnamese: prompt.vietnamese,
          minWords: prompt.minWords,
          maxWords: prompt.maxWords,
          ideas: prompt.ideas,
          usefulWords: prompt.usefulWords,
          draft: schema.writing.draft,
        })
        .from(prompt)
        .leftJoin(schema.writing, inProgress(learnerId, prompt.id))
        .where(
          and(
            eq(prompt.id, promptId),
            or(eq(prompt.state, "published"), sql`${schema.writing.id} is not null`),
          ),
        );
      return row ? { ...row, draft: row.draft ?? "" } : null;
    },

    /**
     * Keeps `text` as the Learner's Writing in progress for `promptId`,
     * starting one when the prompt is published and `text` is more than
     * spaces. Throws WritingPromptNotFoundError when there is no Writing
     * to keep it in and the prompt is not published, and WritingTooLongError
     * when `text` is longer than MAX_WRITING_LENGTH.
     */
    async saveWritingDraft(learnerId: string, promptId: string, text: string): Promise<void> {
      if (text.length > MAX_WRITING_LENGTH) throw new WritingTooLongError();
      const now = clock.now();
      const saved = await db
        .update(schema.writing)
        .set({ draft: text, savedAt: now })
        .where(inProgress(learnerId, promptId))
        .returning({ id: schema.writing.id });
      if (saved.length > 0 || !text.trim()) return;

      const [published] = await db
        .select({ id: schema.writingPrompt.id })
        .from(schema.writingPrompt)
        .where(and(eq(schema.writingPrompt.id, promptId), eq(schema.writingPrompt.state, "published")));
      if (!published) throw new WritingPromptNotFoundError();
      await db
        .insert(schema.writing)
        .values({ learnerId, promptId, draft: text, startedAt: now, savedAt: now })
        // Saved twice at once: the later save wins, as it would one after the other.
        .onConflictDoUpdate({
          target: [schema.writing.learnerId, schema.writing.promptId],
          targetWhere: isNull(schema.writing.completedAt),
          set: { draft: text, savedAt: now },
        });
    },

    /**
     * The published Dịch câu prompts of a topic, by level, then oldest
     * first, each with the Learner's translation in progress.
     */
    async writingSentences(
      learnerId: string,
      filter: WritingSentencesFilter,
    ): Promise<WritingSentence[]> {
      const prompt = schema.writingPrompt;
      const rows = await selectSentences(learnerId)
        .where(
          and(
            sentenceToWrite(),
            eq(prompt.topic, filter.topic),
            filter.level ? eq(prompt.level, filter.level) : undefined,
          ),
        )
        .orderBy(asc(prompt.level), asc(prompt.position));
      return rows.map(withDraft);
    },

    /**
     * Up to `count` published Dịch câu prompts of any topic, in random
     * order, those the Learner has not written yet first.
     */
    async randomWritingSentences(
      learnerId: string,
      filter: RandomWritingSentencesFilter,
    ): Promise<WritingSentence[]> {
      const prompt = schema.writingPrompt;
      const rows = await selectSentences(learnerId)
        .where(and(sentenceToWrite(), filter.level ? eq(prompt.level, filter.level) : undefined))
        .orderBy(sql`${schema.writing.draft} is not null`, sql`random()`)
        .limit(filter.count);
      return rows.map(withDraft);
    },
  };
}
