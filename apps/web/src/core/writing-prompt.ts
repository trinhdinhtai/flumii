import { and, asc, eq, max } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import { tidyExplanation } from "./grammar-text";

/**
 * The Writing Types a Writing Prompt may have, in the order people see
 * them. The list is fixed: each key is a stable, unaccented slug kept on
 * the prompt, and the name is what people read.
 */
export const WRITING_TYPES = [
  { key: "dich-cau", name: "Dịch câu" },
  { key: "dich-doan", name: "Dịch đoạn" },
  { key: "toeic-writing", name: "TOEIC Writing" },
  { key: "ielts-writing", name: "IELTS Writing" },
] as const;

export type WritingType = (typeof WRITING_TYPES)[number];
export type WritingTypeKey = WritingType["key"];

/**
 * The topics a Writing Prompt may be about, in the order people see them.
 * Fixed like WRITING_TYPES: each key is a stable, unaccented slug.
 */
export const WRITING_TOPICS = [
  { key: "du-lich", name: "Du lịch" },
  { key: "am-thuc", name: "Ẩm thực" },
  { key: "van-phong", name: "Văn phòng" },
  { key: "nha-cua", name: "Nhà cửa" },
  { key: "mua-sam", name: "Mua sắm" },
  { key: "truong-hoc", name: "Trường học" },
  { key: "suc-khoe", name: "Sức khoẻ" },
  { key: "thoi-tiet", name: "Thời tiết" },
  { key: "so-thich", name: "Sở thích" },
  { key: "cong-nghe", name: "Công nghệ" },
  { key: "giao-thong", name: "Giao thông" },
  { key: "le-hoi", name: "Lễ hội" },
  { key: "moi-truong", name: "Môi trường" },
  { key: "cam-xuc", name: "Cảm xúc" },
] as const;

export type WritingTopic = (typeof WRITING_TOPICS)[number];
export type WritingTopicKey = WritingTopic["key"];

/** The CEFR levels a Writing Prompt may be at, easiest first. */
export const WRITING_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type WritingLevel = (typeof WRITING_LEVELS)[number];

export type WritingPromptState = "draft" | "published" | "hidden";

/** Everything an Operator writes for a Writing Prompt, saved in one go. */
export type WritingPromptInput = {
  level: WritingLevel;
  type: WritingTypeKey;
  topic: WritingTopicKey;
  english: string;
  vietnamese: string;
  /** The suggested number of words, from `minWords` to `maxWords`. */
  minWords: number;
  maxWords: number;
  /** A few ideas to write about, in Vietnamese; may be empty. */
  ideas: readonly string[];
  /** A few English words worth using; may be empty. */
  usefulWords: readonly string[];
};

export type WritingPrompt = Omit<WritingPromptInput, "ideas" | "usefulWords"> & {
  id: string;
  ideas: string[];
  usefulWords: string[];
  state: WritingPromptState;
};

export type WritingPromptSummary = Pick<
  WritingPrompt,
  "id" | "level" | "type" | "topic" | "english" | "minWords" | "maxWords" | "state"
>;

/** Which Writing Prompts to list; a missing field matches any value. */
export type WritingPromptFilter = {
  level?: WritingLevel;
  type?: WritingTypeKey;
  topic?: WritingTopicKey;
  state?: WritingPromptState;
};

/** What is wrong with a Writing Prompt an Operator wrote. */
export type WritingPromptProblem = "blank-english" | "blank-vietnamese" | "word-range";

/** Thrown when a Writing Prompt has `problems` and so is not saved. */
export class WritingPromptInputError extends Error {
  constructor(public readonly problems: WritingPromptProblem[]) {
    super(`The Writing Prompt is not valid: ${problems.join(", ")}`);
    this.name = "WritingPromptInputError";
  }
}

/** Thrown when a Writing Prompt has Writings, so it is kept. */
export class WritingPromptHasWritingsError extends Error {
  constructor() {
    super("Learners have Writings for this Writing Prompt, so it stays");
    this.name = "WritingPromptHasWritingsError";
  }
}

/** Writing Prompt actions only an Operator may take. Reached through asOperator. */
export function writingPromptEditing({ db, clock }: CoreDeps) {
  return {
    /**
     * Creates a draft Writing Prompt at the end of its level. Returns its
     * id. Throws WritingPromptInputError listing what is wrong with it.
     */
    async createWritingPrompt(input: WritingPromptInput): Promise<string> {
      const prompt = checkPrompt(input);
      const [id] = await insertDraftWritingPrompts(db, clock.now(), [prompt], "operator");
      return id;
    },

    /**
     * Replaces every part of the Writing Prompt `id`, whatever its state,
     * checked as createWritingPrompt checks them. A new level puts it at
     * the end of that level.
     */
    async saveWritingPrompt(id: string, input: WritingPromptInput): Promise<void> {
      const prompt = checkPrompt(input);
      await db.transaction(async (tx) => {
        const [old] = await tx
          .select({ level: schema.writingPrompt.level })
          .from(schema.writingPrompt)
          .where(eq(schema.writingPrompt.id, id))
          .for("update");
        if (!old) throw new Error(`No Writing Prompt "${id}"`);
        await tx
          .update(schema.writingPrompt)
          .set({
            ...prompt,
            ...(old.level !== prompt.level && { position: await endOfLevel(tx, prompt.level) }),
          })
          .where(eq(schema.writingPrompt.id, id));
      });
    },

    /**
     * Publishes the draft or hidden Writing Prompt `id`, so Learners see it.
     * Published again after hiding, it keeps the date it was first published.
     */
    async publishWritingPrompt(id: string): Promise<void> {
      await db.transaction(async (tx) => {
        const [row] = await tx
          .select({ publishedAt: schema.writingPrompt.publishedAt })
          .from(schema.writingPrompt)
          .where(eq(schema.writingPrompt.id, id))
          .for("update");
        if (!row) throw new Error(`No Writing Prompt "${id}"`);
        await tx
          .update(schema.writingPrompt)
          .set({ state: "published", publishedAt: row.publishedAt ?? clock.now() })
          .where(eq(schema.writingPrompt.id, id));
      });
    },

    /** Hides the published Writing Prompt `id` from Learners until it is published again. */
    async hideWritingPrompt(id: string): Promise<void> {
      const hidden = await db
        .update(schema.writingPrompt)
        .set({ state: "hidden" })
        .where(and(eq(schema.writingPrompt.id, id), eq(schema.writingPrompt.state, "published")))
        .returning({ id: schema.writingPrompt.id });
      if (hidden.length === 0) throw new Error("Only a published Writing Prompt can be hidden");
    },

    /**
     * Deletes the Writing Prompt `id`. Throws WritingPromptHasWritingsError
     * when any Learner has a Writing for it, so no one's Writing is lost.
     */
    async deleteWritingPrompt(id: string): Promise<void> {
      await db.transaction(async (tx) => {
        // Locks the prompt so no Writing for it is started while it is deleted.
        const [prompt] = await tx
          .select({ id: schema.writingPrompt.id })
          .from(schema.writingPrompt)
          .where(eq(schema.writingPrompt.id, id))
          .for("update");
        if (!prompt) return;
        if ((await tx.$count(schema.writing, eq(schema.writing.promptId, id))) > 0) {
          throw new WritingPromptHasWritingsError();
        }
        await tx.delete(schema.writingPrompt).where(eq(schema.writingPrompt.id, id));
      });
    },

    /** Every Writing Prompt matching the filter, by level, then oldest first. */
    async listWritingPrompts(filter: WritingPromptFilter): Promise<WritingPromptSummary[]> {
      return db
        .select({
          id: schema.writingPrompt.id,
          level: schema.writingPrompt.level,
          type: schema.writingPrompt.type,
          topic: schema.writingPrompt.topic,
          english: schema.writingPrompt.english,
          minWords: schema.writingPrompt.minWords,
          maxWords: schema.writingPrompt.maxWords,
          state: schema.writingPrompt.state,
        })
        .from(schema.writingPrompt)
        .where(
          and(
            filter.level ? eq(schema.writingPrompt.level, filter.level) : undefined,
            filter.type ? eq(schema.writingPrompt.type, filter.type) : undefined,
            filter.topic ? eq(schema.writingPrompt.topic, filter.topic) : undefined,
            filter.state ? eq(schema.writingPrompt.state, filter.state) : undefined,
          ),
        )
        .orderBy(asc(schema.writingPrompt.level), asc(schema.writingPrompt.position));
    },

    /** The Writing Prompt `id`, or null when there is none. */
    async getWritingPrompt(id: string): Promise<WritingPrompt | null> {
      const [row] = await db
        .select({
          id: schema.writingPrompt.id,
          level: schema.writingPrompt.level,
          type: schema.writingPrompt.type,
          topic: schema.writingPrompt.topic,
          english: schema.writingPrompt.english,
          vietnamese: schema.writingPrompt.vietnamese,
          minWords: schema.writingPrompt.minWords,
          maxWords: schema.writingPrompt.maxWords,
          ideas: schema.writingPrompt.ideas,
          usefulWords: schema.writingPrompt.usefulWords,
          state: schema.writingPrompt.state,
        })
        .from(schema.writingPrompt)
        .where(eq(schema.writingPrompt.id, id));
      return row ?? null;
    },
  };
}

export function isWritingLevel(value: unknown): value is WritingLevel {
  return WRITING_LEVELS.includes(value as WritingLevel);
}

export function isWritingType(value: unknown): value is WritingTypeKey {
  return WRITING_TYPES.some((type) => type.key === value);
}

export function isWritingTopic(value: unknown): value is WritingTopicKey {
  return WRITING_TOPICS.some((topic) => topic.key === value);
}

/** Whether `low` to `high` is a word range a Writing Prompt may suggest. */
export function isWordRange(low: number, high: number): boolean {
  return Number.isInteger(low) && Number.isInteger(high) && low > 0 && low <= high;
}

/**
 * Saves `prompts`, already checked, as drafts at the end of their level, in
 * one go: all are saved or none. Returns their ids in order.
 */
export async function insertDraftWritingPrompts(
  db: Db,
  now: Date,
  prompts: CheckedWritingPrompt[],
  source: "ai" | "operator",
): Promise<string[]> {
  return db.transaction(async (tx) => {
    const ids: string[] = [];
    for (const prompt of prompts) {
      const [created] = await tx
        .insert(schema.writingPrompt)
        .values({
          ...prompt,
          position: await endOfLevel(tx, prompt.level),
          state: "draft",
          source,
          createdAt: now,
        })
        .returning({ id: schema.writingPrompt.id });
      ids.push(created.id);
    }
    return ids;
  });
}

export type CheckedWritingPrompt = ReturnType<typeof checkPrompt>;

/** `input` tidied. Throws WritingPromptInputError listing what is wrong with it. */
export function checkPrompt(input: WritingPromptInput) {
  if (!isWritingLevel(input.level)) throw new Error(`No writing level "${input.level}"`);
  if (!isWritingType(input.type)) throw new Error(`No Writing Type "${input.type}"`);
  if (!isWritingTopic(input.topic)) throw new Error(`No writing topic "${input.topic}"`);
  const english = tidyExplanation(input.english);
  const vietnamese = tidyExplanation(input.vietnamese);
  const problems: WritingPromptProblem[] = [];
  if (!english) problems.push("blank-english");
  if (!vietnamese) problems.push("blank-vietnamese");
  if (!isWordRange(input.minWords, input.maxWords)) problems.push("word-range");
  if (problems.length > 0) throw new WritingPromptInputError(problems);
  return {
    level: input.level,
    type: input.type,
    topic: input.topic,
    english,
    vietnamese,
    minWords: input.minWords,
    maxWords: input.maxWords,
    ideas: tidyList(input.ideas),
    usefulWords: tidyList(input.usefulWords),
  };
}

/** Each item tidied as by tidyLine, blank ones dropped. */
function tidyList(items: readonly string[]): string[] {
  return items.map(tidyLine).filter(Boolean);
}

/** The position after every Writing Prompt of `level`. */
async function endOfLevel(db: Db, level: WritingLevel): Promise<number> {
  const [row] = await db
    .select({ last: max(schema.writingPrompt.position) })
    .from(schema.writingPrompt)
    .where(eq(schema.writingPrompt.level, level));
  return (row?.last ?? -1) + 1;
}
