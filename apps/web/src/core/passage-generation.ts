import { and, desc, eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { AiNotConfiguredError, tryTwice } from "./ai-writing";
import {
  insertDraftPassage,
  tidy,
  type Length,
  type PassageDetails,
} from "./passage";
import type {
  PassageBrief,
  PassageWriter,
  SentencePair,
  Written,
} from "./passage-writer";

/** The most Passages one run may generate. */
export const MAX_PASSAGES_PER_RUN = 5;

/** How many Sentences a Passage of each length has (see GLOSSARY.md). */
export const SENTENCES_BY_LENGTH: Record<Length, { min: number; max: number }> =
  {
    short: { min: 4, max: 6 },
    medium: { min: 8, max: 12 },
    long: { min: 15, max: 20 },
  };

/** A request for `count` Passages with the same level, length and Topic. */
export type PassageBatch = PassageDetails & { count: number };

export type PassageBatchEstimate = {
  count: number;
  sentences: { min: number; max: number };
  costUsd: number;
};

/** Thrown when a run asks for no Passage or more than five. */
export class PassageCountError extends Error {
  constructor(count: number) {
    super(
      `A run generates 1 to ${MAX_PASSAGES_PER_RUN} Passages, not ${count}`,
    );
    this.name = "PassageCountError";
  }
}

function requireWriter(writer: PassageWriter | undefined): PassageWriter {
  if (!writer) throw new AiNotConfiguredError();
  return writer;
}

/** The brief for `batch`, after checking its count and Topic. */
async function briefFor(db: Db, batch: PassageBatch): Promise<PassageBrief> {
  if (
    !Number.isInteger(batch.count) ||
    batch.count < 1 ||
    batch.count > MAX_PASSAGES_PER_RUN
  ) {
    throw new PassageCountError(batch.count);
  }
  const [topic] = await db
    .select({ name: schema.topic.name })
    .from(schema.topic)
    .where(eq(schema.topic.id, batch.topicId));
  if (!topic) throw new Error(`No Topic "${batch.topicId}"`);
  return { level: batch.level, length: batch.length, topic: topic.name };
}

/**
 * Passage generation, only for Operators. Reached through asOperator.
 */
export function passageGeneration({ db, clock, passageWriter }: CoreDeps) {
  return {
    /** Whether AI is set up to generate Passages. */
    canGeneratePassages: passageWriter !== undefined,

    /**
     * What generating `batch` is expected to cost and give, worked out
     * without calling AI.
     */
    async estimatePassageBatch(
      batch: PassageBatch,
    ): Promise<PassageBatchEstimate> {
      const writer = requireWriter(passageWriter);
      const brief = await briefFor(db, batch);
      const perPassage = SENTENCES_BY_LENGTH[batch.length];
      return {
        count: batch.count,
        sentences: {
          min: perPassage.min * batch.count,
          max: perPassage.max * batch.count,
        },
        costUsd: writer.estimateCost(brief, batch.count),
      };
    },

    /**
     * Asks AI for `batch.count` different situations, then writes one draft
     * Passage per situation, all at once. Each AI call that fails or gives
     * something unusable is tried once more; a Passage that still fails is
     * counted as missing, and the others are kept. Returns the new drafts'
     * ids and what the AI calls cost.
     */
    async generatePassages(batch: PassageBatch): Promise<PassageRun> {
      const writer = requireWriter(passageWriter);
      const brief = await briefFor(db, batch);
      const sentences = SENTENCES_BY_LENGTH[batch.length];
      let costUsd = 0;
      const spent = <T>(written: Written<T>) => {
        costUsd += written.costUsd;
        return written.result;
      };

      const avoid = await openingSentences(db, batch);
      const scenarios = await tryTwice(
        async () =>
          spent(
            await writer.planScenarios({ ...brief, count: batch.count, avoid }),
          ),
        (planned) => {
          const distinct = new Map<string, string>();
          for (const scenario of planned.map(tidy).filter(Boolean)) {
            const key = scenario.toLowerCase();
            if (!distinct.has(key)) distinct.set(key, scenario);
          }
          return distinct.size > 0
            ? [...distinct.values()].slice(0, batch.count)
            : null;
        },
      );

      const created = await Promise.all(
        (scenarios ?? []).map(async (scenario) => {
          const pairs = await tryTwice(
            async () =>
              spent(
                await writer.writePassage({ ...brief, scenario, sentences }),
              ),
            (written) => checkedPairs(written, sentences),
          );
          if (!pairs) return null;
          try {
            return await insertDraftPassage(db, clock.now(), batch, "ai", {
              english: pairs.map((pair) => pair.english),
              vietnamese: pairs.map((pair) => pair.vietnamese),
            });
          } catch {
            // A draft that cannot be saved is missing; the run's other
            // drafts and its cost are still reported.
            return null;
          }
        }),
      );
      const ids = created.filter((id) => id !== null);
      return {
        created: ids,
        missing: batch.count - ids.length,
        costUsd: Math.round(costUsd * 1e6) / 1e6,
      };
    },
  };
}

/** What a run of generatePassages gave. */
export type PassageRun = {
  /** The new drafts' ids, in the order their situations were planned. */
  created: string[];
  /** How many Passages asked for could not be written. */
  missing: number;
  /** What the AI calls that answered cost, in USD. */
  costUsd: number;
};

/** How many recent openings of similar Passages AI is told to avoid. */
const AVOIDED_OPENINGS = 30;

/** The first English Sentence of the newest Passages like `batch`. */
async function openingSentences(db: Db, batch: PassageBatch) {
  const rows = await db
    .select({ english: schema.sentence.english })
    .from(schema.passage)
    .innerJoin(
      schema.sentence,
      and(
        eq(schema.sentence.passageId, schema.passage.id),
        eq(schema.sentence.position, 0),
      ),
    )
    .where(
      and(
        eq(schema.passage.topicId, batch.topicId),
        eq(schema.passage.level, batch.level),
      ),
    )
    .orderBy(desc(schema.passage.createdAt))
    .limit(AVOIDED_OPENINGS);
  return rows.flatMap((row) => (row.english ? [row.english] : []));
}

/**
 * The pairs, tidied, when there are as many as the length asks for and
 * none has an empty side; otherwise null.
 */
function checkedPairs(
  pairs: SentencePair[],
  sentences: { min: number; max: number },
): SentencePair[] | null {
  const tidied = pairs.map((pair) => ({
    english: tidy(pair.english),
    vietnamese: tidy(pair.vietnamese),
  }));
  const fits =
    tidied.length >= sentences.min &&
    tidied.length <= sentences.max &&
    tidied.every((pair) => pair.english && pair.vietnamese);
  return fits ? tidied : null;
}
