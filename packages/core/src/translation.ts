import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { getLearner } from "./daily-review";
import { tidy, type Length, type Level } from "./passage";
import type { Topic } from "./topic";
import { passageRunXp } from "./xp-rules";

export const DIRECTIONS = ["en-vi", "vi-en"] as const;

/** Which way a Learner translates: Anh → Việt or Việt → Anh. */
export type Direction = (typeof DIRECTIONS)[number];

/** The direction and level a Learner practises translating with. */
export type TranslationPreferences = { direction: Direction; level: Level };

/** How many times a Learner may try a Sentence in one run. */
export const MAX_ATTEMPTS = 3;

/** A Sentence of a published Passage, to be translated one way. */
export type SentenceToTranslate = {
  passageId: string;
  position: number;
  direction: Direction;
};

/** How a submitted translation went. */
export type TranslationResult = {
  /** Đúng, or null when the Learner compares it with the answers themselves. */
  grade: "correct" | null;
  attemptsLeft: number;
  /** Whether the Sentence is finished: graded Đúng or out of tries. */
  done: boolean;
  /** The Sentence's answers, once it is done; empty before. */
  acceptedTranslations: string[];
  /** XP (lá) earned by finishing the run with this Sentence; 0 for every other submission. */
  xp: number;
};

/** A Sentence the Learner has finished in their run of a Passage. */
export type DoneSentence = {
  position: number;
  /** The Sentence in the language translated from. */
  text: string;
  /** The Learner's tries, oldest first. */
  attempts: string[];
  correct: boolean;
  acceptedTranslations: string[];
};

/** The Sentence the Learner is translating next. */
export type CurrentSentence = {
  position: number;
  /** The Sentence in the language translated from. */
  text: string;
  attemptsLeft: number;
  /** The Learner's tries so far, oldest first. */
  attempts: string[];
};

/** Where a Learner is in translating a Passage one way. */
export type PassagePractice = {
  passageId: string;
  level: Level;
  topic: Topic;
  sentenceCount: number;
  /** The Sentences done in the current run, in order. */
  done: DoneSentence[];
  /** The first Sentence not done yet; null once the Passage is finished. */
  current: CurrentSentence | null;
  finished: boolean;
};

/** Which published Passages a Learner wants to translate. */
export type PassagesToTranslateFilter = {
  level: Level;
  direction: Direction;
  /** Any Topic when missing. */
  topicId?: string;
};

/** A published Passage with the Learner's progress in one direction. */
export type PassageToTranslate = {
  id: string;
  level: Level;
  length: Length;
  topic: Topic;
  /** Its first Sentence in the language translated from. */
  firstSentence: string;
  sentenceCount: number;
  /** Sentences done in the Learner's current run. */
  doneCount: number;
  finished: boolean;
};

/** Thrown when a Learner submits again for a Sentence already finished. */
export class SentenceDoneError extends Error {
  constructor() {
    super("This Sentence is already done in this run");
    this.name = "SentenceDoneError";
  }
}

const DEFAULT_PREFERENCES: TranslationPreferences = {
  direction: "en-vi",
  level: "A2",
};

export function translations({ db, clock }: CoreDeps) {
  return {
    /**
     * The direction and level the Learner last chose, or Anh → Việt at A2
     * before they have chosen any.
     */
    async translationPreferences(
      learnerId: string,
    ): Promise<TranslationPreferences> {
      const learner = await getLearner(db, learnerId);
      return {
        direction: learner.translationDirection ?? DEFAULT_PREFERENCES.direction,
        level: learner.translationLevel ?? DEFAULT_PREFERENCES.level,
      };
    },

    /** Remembers the direction and level the Learner chose. */
    async setTranslationPreferences(
      learnerId: string,
      { direction, level }: TranslationPreferences,
    ): Promise<void> {
      await db
        .update(schema.learner)
        .set({ translationDirection: direction, translationLevel: level })
        .where(eq(schema.learner.id, learnerId));
    },

    /**
     * The published Passages at the filter's level, of its Topic if it has
     * one, newest first, each with how many Sentences the Learner has done
     * in their current run in the filter's direction.
     */
    async passagesToTranslate(
      learnerId: string,
      { level, direction, topicId }: PassagesToTranslateFilter,
    ): Promise<PassageToTranslate[]> {
      const firstSide =
        direction === "en-vi" ? schema.sentence.english : schema.sentence.vietnamese;
      const passages = await db
        .select({
          id: schema.passage.id,
          level: schema.passage.level,
          length: schema.passage.length,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
          firstSentence: sql<string | null>`(
            select ${firstSide} from ${schema.sentence}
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
            eq(schema.passage.state, "published"),
            eq(schema.passage.level, level),
            topicId ? eq(schema.passage.topicId, topicId) : undefined,
          ),
        )
        .orderBy(desc(schema.passage.publishedAt), desc(schema.passage.createdAt));

      const doneCounts = await doneCountsOf(
        db,
        learnerId,
        direction,
        passages.map((p) => p.id),
      );
      return passages.map(({ topicId, topicName, firstSentence, ...p }) => {
        const doneCount = doneCounts.get(p.id) ?? 0;
        return {
          ...p,
          topic: { id: topicId, name: topicName },
          firstSentence: firstSentence ?? "",
          doneCount,
          finished: doneCount === p.sentenceCount,
        };
      });
    },

    /**
     * Where the Learner is in translating the published Passage `passageId`
     * in `direction`: the Sentences done in their current run, with their
     * tries and answers, and the first one not done yet. Null when there
     * is no such published Passage.
     */
    async passagePractice(
      learnerId: string,
      passageId: string,
      direction: Direction,
    ): Promise<PassagePractice | null> {
      const [passage] = await db
        .select({
          level: schema.passage.level,
          topicId: schema.topic.id,
          topicName: schema.topic.name,
        })
        .from(schema.passage)
        .innerJoin(schema.topic, eq(schema.topic.id, schema.passage.topicId))
        .where(
          and(
            eq(schema.passage.id, passageId),
            eq(schema.passage.state, "published"),
          ),
        );
      if (!passage) return null;

      const sentences = await db
        .select({
          id: schema.sentence.id,
          position: schema.sentence.position,
          english: schema.sentence.english,
          vietnamese: schema.sentence.vietnamese,
        })
        .from(schema.sentence)
        .where(eq(schema.sentence.passageId, passageId))
        .orderBy(asc(schema.sentence.position));
      const runId = await latestRunId(db, learnerId, passageId, direction);
      const attempts = runId
        ? await db
            .select({
              sentenceId: schema.translationAttempt.sentenceId,
              text: schema.translationAttempt.text,
              grade: schema.translationAttempt.grade,
            })
            .from(schema.translationAttempt)
            .where(eq(schema.translationAttempt.runId, runId))
            .orderBy(asc(schema.translationAttempt.seq))
        : [];

      const tries = sentences.map((s) =>
        attempts.filter((a) => a.sentenceId === s.id),
      );
      const doneIds = sentences
        .filter((_, i) => isDone(tries[i]))
        .map((s) => s.id);
      const answers = await acceptedTextsOf(db, doneIds, direction);

      const done: DoneSentence[] = [];
      let current: CurrentSentence | null = null;
      for (const [i, s] of sentences.entries()) {
        const text = (direction === "en-vi" ? s.english : s.vietnamese) ?? "";
        const texts = tries[i].map((a) => a.text);
        if (isDone(tries[i])) {
          done.push({
            position: s.position,
            text,
            attempts: texts,
            correct: tries[i].some((a) => a.grade === "correct"),
            acceptedTranslations: answers.get(s.id) ?? [],
          });
        } else if (!current) {
          current = {
            position: s.position,
            text,
            attemptsLeft: MAX_ATTEMPTS - texts.length,
            attempts: texts,
          };
        }
      }

      return {
        passageId,
        level: passage.level,
        topic: { id: passage.topicId, name: passage.topicName },
        sentenceCount: sentences.length,
        done,
        current,
        finished: current === null,
      };
    },

    /**
     * Starts a new run of the published Passage `passageId` in `direction`,
     * so the Learner translates it again from the first Sentence. Earlier
     * tries are kept.
     */
    async redoPassage(
      learnerId: string,
      passageId: string,
      direction: Direction,
    ): Promise<void> {
      await requirePublished(db, passageId);
      await startRun(db, learnerId, passageId, direction, clock.now());
    },

    /**
     * Grades the Learner's translation of a Sentence in their current run
     * of its Passage, starting a run when they have none. It is Đúng when
     * it matches an accepted answer of that Sentence in that direction,
     * ignoring case, runs of spaces and final punctuation. Every try is
     * kept. Throws SentenceDoneError once the Sentence is done in the run.
     */
    async submitTranslation(
      learnerId: string,
      { passageId, position, direction }: SentenceToTranslate,
      text: string,
    ): Promise<TranslationResult> {
      const translation = tidy(text);
      if (!translation) throw new Error("A translation cannot be empty");

      return db.transaction(async (tx) => {
        // Locked so tries submitted at once count one after the other.
        await tx
          .select({ id: schema.learner.id })
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        const sentenceId = await publishedSentenceId(tx, passageId, position);
        const now = clock.now();
        const runId =
          (await latestRunId(tx, learnerId, passageId, direction)) ??
          (await startRun(tx, learnerId, passageId, direction, now));

        const earlier = await tx
          .select({ grade: schema.translationAttempt.grade })
          .from(schema.translationAttempt)
          .where(
            and(
              eq(schema.translationAttempt.runId, runId),
              eq(schema.translationAttempt.sentenceId, sentenceId),
            ),
          );
        if (isDone(earlier)) throw new SentenceDoneError();

        const answers = await acceptedTexts(tx, sentenceId, direction);
        const matched = answers.some(
          (answer) => comparable(answer) === comparable(translation),
        );
        await tx.insert(schema.translationAttempt).values({
          learnerId,
          sentenceId,
          direction,
          runId,
          text: translation,
          grade: matched ? "correct" : null,
          method: matched ? "match" : "self",
          createdAt: now,
        });

        const attemptsLeft = MAX_ATTEMPTS - earlier.length - 1;
        const done = matched || attemptsLeft === 0;
        const xp = done ? await finishedRunXp(tx, learnerId, { passageId, direction }, runId) : 0;
        if (xp > 0) {
          await tx.insert(schema.xpEntry).values({ learnerId, amount: xp, kind: "translation", earnedAt: now });
        }
        return {
          grade: matched ? "correct" : null,
          attemptsLeft,
          done,
          acceptedTranslations: done ? answers : [],
          xp,
        };
      });
    },
  };
}

/**
 * `text` as translations are compared: lower case, runs of spaces
 * collapsed, and without punctuation at the end.
 */
function comparable(text: string): string {
  return tidy(text)
    .toLowerCase()
    .replace(/[\s\p{P}]+$/u, "");
}

/** Whether a Sentence tried these times in a run is done. */
function isDone(attempts: { grade: string | null }[]): boolean {
  return (
    attempts.length >= MAX_ATTEMPTS ||
    attempts.some((a) => a.grade === "correct")
  );
}

/**
 * The XP (lá) the Learner's run `runId` of a Passage earns once its last
 * Sentence is done: for each Sentence, and half of that total, rounded
 * down, when they have finished another run of the Passage in that
 * direction. 0 while a Sentence is left.
 */
async function finishedRunXp(
  db: Db,
  learnerId: string,
  { passageId, direction }: Pick<SentenceToTranslate, "passageId" | "direction">,
  runId: string,
): Promise<number> {
  const sentences = await db
    .select({ id: schema.sentence.id })
    .from(schema.sentence)
    .where(eq(schema.sentence.passageId, passageId));
  const tries = await db
    .select({
      runId: schema.translationAttempt.runId,
      sentenceId: schema.translationAttempt.sentenceId,
      grade: schema.translationAttempt.grade,
    })
    .from(schema.translationAttempt)
    .innerJoin(schema.passageRun, eq(schema.passageRun.id, schema.translationAttempt.runId))
    .where(
      and(
        eq(schema.passageRun.learnerId, learnerId),
        eq(schema.passageRun.passageId, passageId),
        eq(schema.passageRun.direction, direction),
      ),
    );
  const finished = (run: string | null) => translatedAll(sentences, tries.filter((t) => t.runId === run));
  if (!finished(runId)) return 0;

  const otherRuns = new Set(tries.map((t) => t.runId).filter((run) => run !== runId));
  return passageRunXp(sentences.length, [...otherRuns].some(finished));
}

/** Whether a run with these tries has every one of the Passage's `sentences` done. */
export function translatedAll(
  sentences: { id: string }[],
  tries: { sentenceId: string; grade: string | null }[],
): boolean {
  return sentences.every((s) => isDone(tries.filter((t) => t.sentenceId === s.id)));
}

/** Throws unless `passageId` is a published Passage. */
async function requirePublished(db: Db, passageId: string): Promise<void> {
  const [row] = await db
    .select({ id: schema.passage.id })
    .from(schema.passage)
    .where(
      and(eq(schema.passage.id, passageId), eq(schema.passage.state, "published")),
    );
  if (!row) throw new Error(`No published Passage "${passageId}"`);
}

/** The id of the Sentence at `position` of a published Passage. */
async function publishedSentenceId(
  db: Db,
  passageId: string,
  position: number,
): Promise<string> {
  const [row] = await db
    .select({ id: schema.sentence.id })
    .from(schema.sentence)
    .innerJoin(schema.passage, eq(schema.passage.id, schema.sentence.passageId))
    .where(
      and(
        eq(schema.sentence.passageId, passageId),
        eq(schema.sentence.position, position),
        eq(schema.passage.state, "published"),
      ),
    );
  if (!row) {
    throw new Error(
      `No published Sentence ${position} in Passage "${passageId}"`,
    );
  }
  return row.id;
}

/** The accepted answers of a Sentence in one direction, oldest first. */
async function acceptedTexts(
  db: Db,
  sentenceId: string,
  direction: Direction,
): Promise<string[]> {
  const rows = await db
    .select({ text: schema.acceptedTranslation.text })
    .from(schema.acceptedTranslation)
    .where(
      and(
        eq(schema.acceptedTranslation.sentenceId, sentenceId),
        eq(schema.acceptedTranslation.direction, direction),
        eq(schema.acceptedTranslation.state, "accepted"),
      ),
    )
    .orderBy(asc(schema.acceptedTranslation.createdAt));
  return rows.map((r) => r.text);
}

/**
 * How many Sentences of each Passage the Learner has done in their latest
 * run in `direction`. Passages never tried are left out.
 */
async function doneCountsOf(
  db: Db,
  learnerId: string,
  direction: Direction,
  passageIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (passageIds.length === 0) return counts;
  const runs = await db
    .selectDistinctOn([schema.passageRun.passageId], {
      id: schema.passageRun.id,
      passageId: schema.passageRun.passageId,
    })
    .from(schema.passageRun)
    .where(
      and(
        eq(schema.passageRun.learnerId, learnerId),
        eq(schema.passageRun.direction, direction),
        inArray(schema.passageRun.passageId, passageIds),
      ),
    )
    .orderBy(schema.passageRun.passageId, desc(schema.passageRun.seq));
  if (runs.length === 0) return counts;

  const tries = await db
    .select({
      runId: schema.translationAttempt.runId,
      grade: schema.translationAttempt.grade,
      sentenceId: schema.translationAttempt.sentenceId,
    })
    .from(schema.translationAttempt)
    .where(
      inArray(
        schema.translationAttempt.runId,
        runs.map((r) => r.id),
      ),
    );
  for (const run of runs) {
    const bySentence = Map.groupBy(
      tries.filter((t) => t.runId === run.id),
      (t) => t.sentenceId,
    );
    const done = [...bySentence.values()].filter(isDone).length;
    counts.set(run.passageId, done);
  }
  return counts;
}

/** The accepted answers of each Sentence in one direction, oldest first. */
async function acceptedTextsOf(
  db: Db,
  sentenceIds: string[],
  direction: Direction,
): Promise<Map<string, string[]>> {
  const answers = new Map<string, string[]>();
  if (sentenceIds.length === 0) return answers;
  const rows = await db
    .select({
      sentenceId: schema.acceptedTranslation.sentenceId,
      text: schema.acceptedTranslation.text,
    })
    .from(schema.acceptedTranslation)
    .where(
      and(
        inArray(schema.acceptedTranslation.sentenceId, sentenceIds),
        eq(schema.acceptedTranslation.direction, direction),
        eq(schema.acceptedTranslation.state, "accepted"),
      ),
    )
    .orderBy(asc(schema.acceptedTranslation.createdAt));
  for (const { sentenceId, text } of rows) {
    answers.set(sentenceId, [...(answers.get(sentenceId) ?? []), text]);
  }
  return answers;
}

/** The Learner's latest run of a Passage in one direction, if any. */
async function latestRunId(
  db: Db,
  learnerId: string,
  passageId: string,
  direction: Direction,
): Promise<string | null> {
  const [run] = await db
    .select({ id: schema.passageRun.id })
    .from(schema.passageRun)
    .where(
      and(
        eq(schema.passageRun.learnerId, learnerId),
        eq(schema.passageRun.passageId, passageId),
        eq(schema.passageRun.direction, direction),
      ),
    )
    .orderBy(desc(schema.passageRun.seq))
    .limit(1);
  return run?.id ?? null;
}

async function startRun(
  db: Db,
  learnerId: string,
  passageId: string,
  direction: Direction,
  startedAt: Date,
): Promise<string> {
  const [run] = await db
    .insert(schema.passageRun)
    .values({ learnerId, passageId, direction, startedAt })
    .returning({ id: schema.passageRun.id });
  return run.id;
}
