import { and, asc, desc, eq, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import type { Topic } from "./topic";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export const LENGTHS = ["short", "medium", "long"] as const;

export type Level = (typeof LEVELS)[number];
export type Length = (typeof LENGTHS)[number];
export type PassageState = "draft" | "published" | "hidden";
/** Who wrote a Passage: AI, or an Operator by hand. */
export type PassageSource = "ai" | "operator";

/** How a Passage is filed. */
export type PassageDetails = { level: Level; length: Length; topicId: string };

/** Which Passages to list; a missing field matches any value. */
export type PassageFilter = {
  state?: PassageState;
  level?: Level;
  topicId?: string;
};

export type PassageSummary = {
  id: string;
  level: Level;
  length: Length;
  topic: Topic;
  state: PassageState;
  source: PassageSource;
  firstSentence: string;
  sentenceCount: number;
};

/** A Passage with both sides, Sentence by Sentence. */
export type Passage = {
  id: string;
  level: Level;
  length: Length;
  topic: Topic;
  state: PassageState;
  source: PassageSource;
  english: string[];
  vietnamese: string[];
};

/**
 * Splits a pasted text into Sentences: at each line break, and after a
 * full stop, question or exclamation mark followed by a space.
 */
function splitSentences(text: string): string[] {
  return text
    .normalize("NFC")
    .split(/\n+|(?<=[.!?…])\s+/)
    .map(tidy)
    .filter(Boolean);
}

async function requireTopic(db: Db, topicId: string): Promise<void> {
  const [topic] = await db
    .select({ id: schema.topic.id })
    .from(schema.topic)
    .where(eq(schema.topic.id, topicId));
  if (!topic) throw new Error(`No Topic "${topicId}"`);
}

/** Passage actions only an Operator may take. Reached through asOperator. */
export function passageEditing({ db, clock }: CoreDeps) {
  return {
    /**
     * Creates a draft Passage from an English and a Vietnamese text, each
     * split into Sentences. Returns its id.
     */
    async createPassage(
      input: PassageDetails & { english: string; vietnamese: string },
    ): Promise<string> {
      await requireTopic(db, input.topicId);
      return insertDraftPassage(db, clock.now(), input, "operator", {
        english: splitSentences(input.english),
        vietnamese: splitSentences(input.vietnamese),
      });
    },

    /**
     * Replaces the text of the Sentence at `position` on one side of a
     * draft. An empty text is kept: it only stops the draft being published.
     */
    async editDraftSentence(
      id: string,
      side: Side,
      position: number,
      text: string,
    ): Promise<void> {
      await changeDraftSide(db, id, side, (sentences) => {
        requirePosition(sentences, position);
        sentences[position] = tidy(text);
      });
    },

    /**
     * Joins the Sentence at `position` on one side of a draft with the one
     * after it, so that side has one Sentence fewer.
     */
    async mergeDraftSentences(
      id: string,
      side: Side,
      position: number,
    ): Promise<void> {
      await changeDraftSide(db, id, side, (sentences) => {
        requirePosition(sentences, position);
        requirePosition(sentences, position + 1);
        const [first, second] = sentences.slice(position, position + 2);
        sentences.splice(position, 2, tidy(`${first} ${second}`));
      });
    },

    /**
     * Cuts the Sentence at `position` on one side of a draft in two, at
     * character `at` of its text, so that side has one Sentence more.
     * Throws when either piece would have no text.
     */
    async splitDraftSentence(
      id: string,
      side: Side,
      position: number,
      at: number,
    ): Promise<void> {
      await changeDraftSide(db, id, side, (sentences) => {
        requirePosition(sentences, position);
        const text = sentences[position];
        const before = tidy(text.slice(0, at));
        const after = tidy(text.slice(at));
        if (!Number.isInteger(at) || at <= 0 || !before || !after) {
          throw new Error(`Cannot split the Sentence at ${at}`);
        }
        sentences.splice(position, 1, before, after);
      });
    },

    /** Files the draft `id` under another level, length or Topic. */
    async setDraftPassageDetails(
      id: string,
      details: PassageDetails,
    ): Promise<void> {
      await requireTopic(db, details.topicId);
      await db.transaction(async (tx) => {
        await requireDraft(tx, id);
        await tx
          .update(schema.passage)
          .set({
            level: details.level,
            length: details.length,
            topicId: details.topicId,
          })
          .where(eq(schema.passage.id, id));
      });
    },

    /**
     * Publishes the draft `id` when both sides have the same number of
     * Sentences, at least one, and none is empty. Each Sentence then keeps
     * its position for good, and starts with the other side of its pair as
     * its Accepted Translation in each direction. Otherwise returns every
     * reason it cannot be published yet.
     */
    async publishPassage(id: string): Promise<PublishResult> {
      return db.transaction(async (tx) => {
        // Locked so two publishes at once cannot both add the answers.
        const [row] = await tx
          .select({ state: schema.passage.state })
          .from(schema.passage)
          .where(eq(schema.passage.id, id))
          .for("update");
        if (!row) throw new Error(`No Passage "${id}"`);
        if (row.state !== "draft") {
          return { published: false, reasons: [{ kind: "not-draft" }] };
        }

        const reasons = publishBlockers(await readSides(tx, id));
        if (reasons.length > 0) return { published: false, reasons };

        const now = clock.now();
        await tx
          .update(schema.passage)
          .set({ state: "published", publishedAt: now })
          .where(eq(schema.passage.id, id));
        const sentences = await tx
          .select()
          .from(schema.sentence)
          .where(eq(schema.sentence.passageId, id));
        const fromPassage = { source: "passage", state: "accepted", createdAt: now } as const;
        await tx.insert(schema.acceptedTranslation).values(
          sentences.flatMap((s) => [
            { ...fromPassage, sentenceId: s.id, direction: "en-vi" as const, text: s.vietnamese! },
            { ...fromPassage, sentenceId: s.id, direction: "vi-en" as const, text: s.english! },
          ]),
        );
        return { published: true };
      });
    },

    /**
     * Every Accepted Translation of the Sentence at `position` of Passage
     * `passageId`, Anh → Việt first, oldest first within a direction.
     */
    async acceptedTranslationsOf(
      passageId: string,
      position: number,
    ): Promise<AcceptedTranslation[]> {
      return db
        .select({
          direction: schema.acceptedTranslation.direction,
          text: schema.acceptedTranslation.text,
          source: schema.acceptedTranslation.source,
          state: schema.acceptedTranslation.state,
        })
        .from(schema.acceptedTranslation)
        .innerJoin(
          schema.sentence,
          eq(schema.sentence.id, schema.acceptedTranslation.sentenceId),
        )
        .where(
          and(
            eq(schema.sentence.passageId, passageId),
            eq(schema.sentence.position, position),
          ),
        )
        .orderBy(
          asc(schema.acceptedTranslation.direction),
          asc(schema.acceptedTranslation.createdAt),
        );
    },

    /**
     * Deletes the draft `id` with its Sentences. A published Passage is
     * never deleted: Learners' history points at its Sentences.
     */
    async deleteDraftPassage(id: string): Promise<void> {
      await db.transaction(async (tx) => {
        await requireDraft(tx, id);
        await tx.delete(schema.passage).where(eq(schema.passage.id, id));
      });
    },

    /**
     * Every Passage matching the filter, newest first, with its first
     * English Sentence and its number of Sentence pairs.
     */
    async listPassages(filter: PassageFilter): Promise<PassageSummary[]> {
      const rows = await db
        .select({
          id: schema.passage.id,
          level: schema.passage.level,
          length: schema.passage.length,
          state: schema.passage.state,
          source: schema.passage.source,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
          firstSentence: sql<string | null>`(
            select ${schema.sentence.english} from ${schema.sentence}
            where ${schema.sentence.passageId} = ${schema.passage.id}
            and ${schema.sentence.position} = 0)`,
          sentenceCount: sql<number>`(
            select count(*) from ${schema.sentence}
            where ${schema.sentence.passageId} = ${schema.passage.id})`.mapWith(
            Number,
          ),
        })
        .from(schema.passage)
        .innerJoin(schema.topic, eq(schema.topic.id, schema.passage.topicId))
        .where(
          and(
            filter.state ? eq(schema.passage.state, filter.state) : undefined,
            filter.level ? eq(schema.passage.level, filter.level) : undefined,
            filter.topicId
              ? eq(schema.passage.topicId, filter.topicId)
              : undefined,
          ),
        )
        .orderBy(desc(schema.passage.createdAt));
      return rows.map(({ topicId, topicName, firstSentence, ...passage }) => ({
        ...passage,
        topic: { id: topicId, name: topicName },
        firstSentence: firstSentence ?? "",
      }));
    },

    /** The Passage `id` with both sides, or null when there is none. */
    async getPassage(id: string): Promise<Passage | null> {
      const [row] = await db
        .select({
          id: schema.passage.id,
          level: schema.passage.level,
          length: schema.passage.length,
          state: schema.passage.state,
          source: schema.passage.source,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
        })
        .from(schema.passage)
        .innerJoin(schema.topic, eq(schema.topic.id, schema.passage.topicId))
        .where(eq(schema.passage.id, id));
      if (!row) return null;

      const { topicId, topicName, ...passage } = row;
      return {
        ...passage,
        topic: { id: topicId, name: topicName },
        ...(await readSides(db, id)),
      };
    },
  };
}

export type Side = "english" | "vietnamese";

type Sides = Record<Side, string[]>;

/** Why a Passage cannot be published yet. */
export type PublishBlocker =
  | { kind: "not-draft" }
  | { kind: "no-sentences" }
  | { kind: "count-mismatch"; english: number; vietnamese: number }
  | { kind: "empty-sentence"; side: Side; position: number };

export type PublishResult =
  | { published: true }
  | { published: false; reasons: PublishBlocker[] };

export type AcceptedTranslation = {
  direction: "en-vi" | "vi-en";
  text: string;
  source: "passage" | "learner";
  state: "accepted" | "pending" | "hidden";
};

function publishBlockers({ english, vietnamese }: Sides): PublishBlocker[] {
  if (english.length === 0 && vietnamese.length === 0) {
    return [{ kind: "no-sentences" }];
  }
  const reasons: PublishBlocker[] = [];
  if (english.length !== vietnamese.length) {
    reasons.push({
      kind: "count-mismatch",
      english: english.length,
      vietnamese: vietnamese.length,
    });
  }
  for (const side of ["english", "vietnamese"] as const) {
    for (const [position, text] of { english, vietnamese }[side].entries()) {
      if (!text) reasons.push({ kind: "empty-sentence", side, position });
    }
  }
  return reasons;
}

/** Thrown when a change only a draft allows is asked of a published Passage. */
export class PassageNotDraftError extends Error {
  constructor() {
    super("Only a draft Passage can be changed this way");
    this.name = "PassageNotDraftError";
  }
}

/** `text` in NFC form, trimmed, with runs of spaces collapsed. */
export function tidy(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/g, " ");
}

function requirePosition(sentences: string[], position: number) {
  if (!Number.isInteger(position) || !(position in sentences)) {
    throw new Error(`No Sentence at position ${position}`);
  }
}

/**
 * Throws unless `id` is a draft. Call it in a transaction: it locks the
 * Passage so it cannot be published while the draft is being changed.
 */
async function requireDraft(db: Db, id: string): Promise<void> {
  const [row] = await db
    .select({ state: schema.passage.state })
    .from(schema.passage)
    .where(eq(schema.passage.id, id))
    .for("update");
  if (!row) throw new Error(`No Passage "${id}"`);
  if (row.state !== "draft") throw new PassageNotDraftError();
}

/** Applies `change` to one side of the draft `id` and saves both sides. */
async function changeDraftSide(
  db: Db,
  id: string,
  side: Side,
  change: (sentences: string[]) => void,
) {
  await db.transaction(async (tx) => {
    await requireDraft(tx, id);
    const sides = await readSides(tx, id);
    change(sides[side]);
    await writeSides(tx, id, sides);
  });
}

async function readSides(db: Db, passageId: string): Promise<Sides> {
  const rows = await db
    .select({
      english: schema.sentence.english,
      vietnamese: schema.sentence.vietnamese,
    })
    .from(schema.sentence)
    .where(eq(schema.sentence.passageId, passageId))
    .orderBy(asc(schema.sentence.position));
  return {
    english: rows.flatMap((r) => (r.english === null ? [] : [r.english])),
    vietnamese: rows.flatMap((r) =>
      r.vietnamese === null ? [] : [r.vietnamese],
    ),
  };
}

/** Saves a new draft Passage with `sides` as its Sentences. Returns its id. */
export async function insertDraftPassage(
  db: Db,
  createdAt: Date,
  details: PassageDetails,
  source: PassageSource,
  sides: Sides,
): Promise<string> {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(schema.passage)
      .values({
        level: details.level,
        length: details.length,
        topicId: details.topicId,
        state: "draft",
        source,
        createdAt,
      })
      .returning({ id: schema.passage.id });
    await writeSides(tx, created.id, sides);
    return created.id;
  });
}

/** Replaces a draft's Sentences with `sides`, paired by position. */
async function writeSides(db: Db, passageId: string, sides: Sides) {
  await db
    .delete(schema.sentence)
    .where(eq(schema.sentence.passageId, passageId));
  const count = Math.max(sides.english.length, sides.vietnamese.length);
  if (count === 0) return;
  await db.insert(schema.sentence).values(
    Array.from({ length: count }, (_, position) => ({
      passageId,
      position,
      english: sides.english[position] ?? null,
      vietnamese: sides.vietnamese[position] ?? null,
    })),
  );
}
