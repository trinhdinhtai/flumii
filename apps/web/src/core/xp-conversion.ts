import { and, asc, type Column, count, eq, exists, inArray, isNotNull, lt, min, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { translatedAll } from "./translation";
import { dictationRunXp, passageRunXp, XP_PER_LESSON_WORD, XP_PER_REVIEWED_CARD } from "./xp-rules";

/** What converting past learning gave: to how many Learners, and how much XP in all. */
export type XpConversion = { learners: number; xp: number };

export function xpConversions({ db, clock }: CoreDeps) {
  return {
    /**
     * Gives each Learner the XP (lá) their Daily Review, Learn Session,
     * Dictation and translating from before XP existed earns by the XP
     * rules, as one `conversion` row toward their total.
     * Only learning from before the Learner first earned XP counts: what
     * came after earned its XP as it happened. A Learner converted already,
     * or with nothing to convert, is left as they are, so running it again
     * changes nothing. Returns how many Learners it gave XP and how much.
     */
    async convertPastXp(): Promise<XpConversion> {
      const done: XpConversion = { learners: 0, xp: 0 };
      const learners = await db.select({ id: schema.learner.id }).from(schema.learner);
      for (const { id: learnerId } of learners) {
        await db.transaction(async (tx) => {
          // Locked like the actions that award XP, so none races the conversion.
          await tx
            .select({ id: schema.learner.id })
            .from(schema.learner)
            .where(eq(schema.learner.id, learnerId))
            .for("update");
          const [converted] = await tx
            .select({ id: schema.xpEntry.id })
            .from(schema.xpEntry)
            .where(and(eq(schema.xpEntry.learnerId, learnerId), eq(schema.xpEntry.kind, "conversion")));
          if (converted) return;
          // Learning since the Learner first earned XP earned its own.
          const [{ since }] = await tx
            .select({ since: min(schema.xpEntry.earnedAt) })
            .from(schema.xpEntry)
            .where(eq(schema.xpEntry.learnerId, learnerId));
          const past = { learnerId, before: since };
          const xp =
            (await reviewXp(tx, past)) +
            (await learnSessionXp(tx, past)) +
            (await dictationXp(tx, past)) +
            (await translationXp(tx, past));
          if (xp === 0) return;
          await tx
            .insert(schema.xpEntry)
            .values({ learnerId, amount: xp, kind: "conversion", earnedAt: clock.now() });
          done.learners += 1;
          done.xp += xp;
        });
      }
      return done;
    },
  };
}

/** The Learner whose past learning to convert: what they did `before` they first earned XP, or ever when they have not. */
type Past = { learnerId: string; before: Date | null };

/** Whether `column` is earlier than `before`; always, with no `before`. */
function earlierThan(column: Column, before: Date | null) {
  return before ? lt(column, before) : undefined;
}

/** The XP for the Learner's Daily Review Ratings: every Rating of a Card but its first, from its lesson or Biết rồi. */
async function reviewXp(db: Db, { learnerId, before }: Past): Promise<number> {
  const earlier = alias(schema.reviewLog, "earlier");
  const [{ ratings }] = await db
    .select({ ratings: count() })
    .from(schema.reviewLog)
    .innerJoin(schema.card, eq(schema.card.id, schema.reviewLog.cardId))
    .where(
      and(
        eq(schema.card.learnerId, learnerId),
        earlierThan(schema.reviewLog.reviewedAt, before),
        exists(
          db
            .select({ id: earlier.id })
            .from(earlier)
            .where(and(eq(earlier.cardId, schema.reviewLog.cardId), lt(earlier.seq, schema.reviewLog.seq))),
        ),
      ),
    );
  return ratings * XP_PER_REVIEWED_CARD;
}

/**
 * The XP for the Words the Learner learned in Learn Session lessons, the
 * same for each, so how they group into lessons by when their Cards were
 * made does not matter. Biết rồi earns none.
 */
async function learnSessionXp(db: Db, { learnerId, before }: Past): Promise<number> {
  const [{ words }] = await db
    .select({ words: count() })
    .from(schema.card)
    .where(
      and(
        eq(schema.card.learnerId, learnerId),
        eq(schema.card.origin, "lesson"),
        earlierThan(schema.card.createdAt, before),
      ),
    );
  return words * XP_PER_LESSON_WORD;
}

/**
 * The XP for the Learner's completed Dictation Runs, by how their lines
 * went; a run is a redo when one of the lesson was completed before it.
 * Runs of a lesson are completed in order.
 * A song's repeated lines are never typed, so they have no outcome.
 */
async function dictationXp(db: Db, { learnerId, before }: Past): Promise<number> {
  const runs = await db
    .select({
      lessonId: schema.dictationRun.lessonId,
      typed: count(schema.dictationLineOutcome.lineId),
      typedRight: sql<number>`count(*) filter (where ${schema.dictationLineOutcome.outcome} = 'typed-right')`.mapWith(Number),
    })
    .from(schema.dictationRun)
    .leftJoin(schema.dictationLineOutcome, eq(schema.dictationLineOutcome.runId, schema.dictationRun.id))
    .where(
      and(
        eq(schema.dictationRun.learnerId, learnerId),
        isNotNull(schema.dictationRun.completedAt),
        earlierThan(schema.dictationRun.completedAt, before),
      ),
    )
    .groupBy(schema.dictationRun.id)
    .orderBy(asc(schema.dictationRun.number));
  const completed = new Set<string>();
  let xp = 0;
  for (const { lessonId, typed, typedRight } of runs) {
    xp += dictationRunXp({ typed, typedRight }, completed.has(lessonId));
    completed.add(lessonId);
  }
  return xp;
}

/**
 * The XP for the Learner's Passage runs translated to the end, every
 * Sentence done; a run is a redo when one of the Passage in its direction
 * was finished before it. Only the latest run takes translations, so runs
 * finish in the order they start. Translations sent in no run are left out.
 */
async function translationXp(db: Db, { learnerId, before }: Past): Promise<number> {
  const tries = await db
    .select({
      runId: schema.passageRun.id,
      seq: schema.passageRun.seq,
      passageId: schema.passageRun.passageId,
      direction: schema.passageRun.direction,
      sentenceId: schema.translationAttempt.sentenceId,
      grade: schema.translationAttempt.grade,
      createdAt: schema.translationAttempt.createdAt,
    })
    .from(schema.translationAttempt)
    .innerJoin(schema.passageRun, eq(schema.passageRun.id, schema.translationAttempt.runId))
    .where(eq(schema.passageRun.learnerId, learnerId));
  const passageIds = [...new Set(tries.map((t) => t.passageId))];
  const sentences = passageIds.length
    ? await db
        .select({ id: schema.sentence.id, passageId: schema.sentence.passageId })
        .from(schema.sentence)
        .where(inArray(schema.sentence.passageId, passageIds))
    : [];

  const runs = Map.groupBy(tries, (t) => t.runId);
  const finished = [...runs.values()]
    .map((runTries) => {
      const { passageId, direction, seq } = runTries[0];
      const own = sentences.filter((s) => s.passageId === passageId);
      const done = translatedAll(own, runTries);
      // No Sentence is tried once done, so the last try finished the run.
      const finishedAt = Math.max(...runTries.map((t) => t.createdAt.getTime()));
      return { key: `${passageId} ${direction}`, sentences: own.length, done, finishedAt, seq };
    })
    .filter((run) => run.done && (!before || run.finishedAt < before.getTime()))
    .sort((a, b) => a.seq - b.seq);
  const translated = new Set<string>();
  let xp = 0;
  for (const run of finished) {
    xp += passageRunXp(run.sentences, translated.has(run.key));
    translated.add(run.key);
  }
  return xp;
}
