import { and, asc, count, desc, eq, isNotNull, max } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { isDictationRight, repeatedLines } from "./dictation-text";
import { dictationRunXp } from "./xp-rules";

/**
 * How a Dictation Line went in a Dictation Run: typed right with no word of
 * the answer seen, or with the answer seen. A line without one is not done.
 */
export type DictationOutcome = (typeof schema.dictationLineOutcome.$inferSelect)["outcome"];

/**
 * Where a Dictation Line is in a Dictation Run: its outcome, "repeated" for a
 * repeated line of a Song Lesson, which is never typed and so is never done
 * or left, or null for a line not done.
 */
export type DictationLineState = DictationOutcome | "repeated" | null;

/** Where a Learner is in a Dictation Lesson. */
export type DictationProgress = {
  /**
   * Which of their Dictation Runs of the Lesson it is, from 1: their latest
   * one, or the first, not begun until a line is saved in it.
   */
  run: number;
  /** How many Dictation Runs of the Lesson they have completed. */
  completions: number;
  /** How each line went in the run, in order, as DictationLineState tells. */
  outcomes: DictationLineState[];
};

/** Where the Learner is after saving a Dictation Line, and the XP (lá) saving it earned. */
export type SavedDictationLine = DictationProgress & {
  /** XP earned by completing the run with this line; 0 for every other line. */
  xp: number;
};

/** A Dictation Line in a Learner's Dictation Run. */
export type DictationRunLine = {
  lessonId: string;
  /** The run being done, numbered as in DictationProgress. */
  run: number;
  position: number;
};

/** What the Learner did with a Dictation Line: typed it, or saw any word of its answer. */
export type DictationAnswer = { outcome: "typed-right"; typed: string } | { outcome: "answer-seen" };

/** Thrown when a Dictation Line saved as typed right is not. */
export class DictationLineNotRightError extends Error {
  constructor() {
    super("This is not the Dictation Line typed right");
    this.name = "DictationLineNotRightError";
  }
}

/** The Dictation Runs of Learners. */
export function dictationRuns({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * Saves how the Learner's Dictation Line went, graded again here when
     * they typed it, and returns where they are now. The first line saved
     * begins the run, and the last one left completes it, which earns XP
     * (lá): for each line typed, a song's repeated lines not, and more for
     * each typed right; half, rounded down, when the Learner has completed
     * the lesson before. A line that has an
     * outcome in the run keeps it, so saving it again is safe and earns
     * nothing. Throws
     * DictationLineNotRightError when the typed line is wrong; null, with
     * nothing saved, when the Lesson is not published.
     */
    async saveDictationLine(
      learnerId: string,
      { lessonId, run: number, position }: DictationRunLine,
      answer: DictationAnswer,
    ): Promise<SavedDictationLine | null> {
      return db.transaction(async (tx) => {
        // Locked so lines saved at once, from two devices too, go in one run.
        await tx
          .select({ id: schema.learner.id })
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        const [lesson] = await tx
          .select({ state: schema.dictationLesson.state })
          .from(schema.dictationLesson)
          .where(eq(schema.dictationLesson.id, lessonId));
        if (lesson?.state !== "published") return null;
        const [line] = await tx
          .select({
            id: schema.dictationLine.id,
            english: schema.dictationLine.english,
            acceptedSpellings: schema.dictationLine.acceptedSpellings,
          })
          .from(schema.dictationLine)
          .where(and(eq(schema.dictationLine.lessonId, lessonId), eq(schema.dictationLine.position, position)));
        if (!line) throw new Error(`No Dictation Line at position ${position}`);
        if (answer.outcome === "typed-right" && !isDictationRight(line, answer.typed)) {
          throw new DictationLineNotRightError();
        }

        const lines = await readRunLines(tx, lessonId);
        if (lines.some(({ id, repeated }) => id === line.id && repeated)) {
          throw new Error(`Line ${position} of "${lessonId}" is a repeated line, which is not typed`);
        }

        const before = await readProgress(tx, learnerId, lessonId);
        // Runs are completed in order, so the one to save in follows the last
        // completed. A completed one has every line's outcome already.
        if (number >= 1 && number <= before.completions) return { ...before, xp: 0 };
        if (number !== before.completions + 1) throw new Error(`Cannot begin run ${number} of "${lessonId}"`);

        const now = clock.now();
        const runId = await findOrBeginRun(tx, learnerId, lessonId, number, now);
        await tx
          .insert(schema.dictationLineOutcome)
          .values({ runId, lineId: line.id, outcome: answer.outcome, createdAt: now })
          .onConflictDoNothing();
        const after = await readProgress(tx, learnerId, lessonId);
        if (after.outcomes.includes(null)) return { ...after, xp: 0 };
        await tx.update(schema.dictationRun).set({ completedAt: now }).where(eq(schema.dictationRun.id, runId));
        const xp = runXp(after.outcomes, before.completions > 0);
        await tx.insert(schema.xpEntry).values({ learnerId, amount: xp, kind: "dictation", earnedAt: now });
        return { ...after, completions: number, xp };
      });
    },
  };
}

/** The XP (lá) a completed run earns, by how its lines went; `completedBefore` when the Learner has completed the lesson before. */
function runXp(outcomes: DictationLineState[], completedBefore: boolean): number {
  const typed = outcomes.filter((outcome) => outcome !== "repeated").length;
  const typedRight = outcomes.filter((outcome) => outcome === "typed-right").length;
  return dictationRunXp({ typed, typedRight }, completedBefore);
}

async function findOrBeginRun(
  db: Db,
  learnerId: string,
  lessonId: string,
  number: number,
  now: Date,
): Promise<string> {
  const [run] = await db
    .select({ id: schema.dictationRun.id })
    .from(schema.dictationRun)
    .where(
      and(
        eq(schema.dictationRun.learnerId, learnerId),
        eq(schema.dictationRun.lessonId, lessonId),
        eq(schema.dictationRun.number, number),
      ),
    );
  if (run) return run.id;
  const [begun] = await db
    .insert(schema.dictationRun)
    .values({ learnerId, lessonId, number, startedAt: now })
    .returning({ id: schema.dictationRun.id });
  return begun.id;
}

/** Where the Learner is in the Dictation Lesson `lessonId`, by their latest run of it. */
export async function readProgress(db: Db, learnerId: string, lessonId: string): Promise<DictationProgress> {
  const [latest] = await db
    .select({ id: schema.dictationRun.id, number: schema.dictationRun.number })
    .from(schema.dictationRun)
    .where(and(eq(schema.dictationRun.learnerId, learnerId), eq(schema.dictationRun.lessonId, lessonId)))
    .orderBy(desc(schema.dictationRun.number))
    .limit(1);
  const [{ completions }] = await db
    .select({ completions: count() })
    .from(schema.dictationRun)
    .where(
      and(
        eq(schema.dictationRun.learnerId, learnerId),
        eq(schema.dictationRun.lessonId, lessonId),
        isNotNull(schema.dictationRun.completedAt),
      ),
    );
  const lines = await readRunLines(db, lessonId);
  const outcomes = latest
    ? await db.select().from(schema.dictationLineOutcome).where(eq(schema.dictationLineOutcome.runId, latest.id))
    : [];
  const byLine = new Map(outcomes.map(({ lineId, outcome }) => [lineId, outcome]));
  return {
    run: latest?.number ?? 1,
    completions,
    outcomes: lines.map(({ id, repeated }) => (repeated ? "repeated" : (byLine.get(id) ?? null))),
  };
}

/** The lines of the Dictation Lesson `lessonId` in order, each telling whether it is a repeated line. */
async function readRunLines(db: Db, lessonId: string): Promise<{ id: string; repeated: boolean }[]> {
  const lines = await db
    .select({
      id: schema.dictationLine.id,
      english: schema.dictationLine.english,
      youtubeVideoId: schema.dictationLesson.youtubeVideoId,
    })
    .from(schema.dictationLine)
    .innerJoin(schema.dictationLesson, eq(schema.dictationLesson.id, schema.dictationLine.lessonId))
    .where(eq(schema.dictationLine.lessonId, lessonId))
    .orderBy(asc(schema.dictationLine.position));
  const repeated = repeatedLinesOf(lines[0]?.youtubeVideoId ?? null, lines.map(({ english }) => english));
  return lines.map(({ id }, i) => ({ id, repeated: repeated[i] }));
}

/**
 * Which lines of a Dictation Lesson are repeated lines, from their English
 * in order. Only a Song Lesson, heard from the video `youtubeVideoId`, has
 * any: two lines of any other lesson alike are both typed.
 */
export function repeatedLinesOf(youtubeVideoId: string | null, english: string[]): boolean[] {
  return youtubeVideoId ? repeatedLines(english) : english.map(() => false);
}

/** How a Learner stands with a Dictation Lesson they have saved a line of. */
export type DictationStanding = {
  /** How many Dictation Runs of it they have completed. */
  completions: number;
  /** Their run not completed yet: how many lines are done and when the last was. */
  underWay: { done: number; lastAt: Date } | null;
};

/** How the Learner stands with each Dictation Lesson they have begun, by its id. */
export async function readStandings(db: Db, learnerId: string): Promise<Map<string, DictationStanding>> {
  const runs = await db
    .select({
      lessonId: schema.dictationRun.lessonId,
      completedAt: schema.dictationRun.completedAt,
      done: count(schema.dictationLineOutcome.lineId),
      lastAt: max(schema.dictationLineOutcome.createdAt),
    })
    .from(schema.dictationRun)
    .leftJoin(schema.dictationLineOutcome, eq(schema.dictationLineOutcome.runId, schema.dictationRun.id))
    .where(eq(schema.dictationRun.learnerId, learnerId))
    .groupBy(schema.dictationRun.id);
  const standings = new Map<string, DictationStanding>();
  for (const { lessonId, completedAt, done, lastAt } of runs) {
    const standing = standings.get(lessonId) ?? { completions: 0, underWay: null };
    if (completedAt) standing.completions += 1;
    // A run begins with its first line saved, so one under way has a last line.
    else standing.underWay = { done, lastAt: lastAt ?? new Date(0) };
    standings.set(lessonId, standing);
  }
  return standings;
}

/** How many Dictation Runs all Learners have begun of each lesson of a Dictation Collection, by its id; none for a lesson nobody has. */
export async function readRunCounts(db: Db, collectionId: string): Promise<Map<string, number>> {
  const counts = await db
    .select({ lessonId: schema.dictationRun.lessonId, runs: count() })
    .from(schema.dictationRun)
    .innerJoin(schema.dictationLesson, eq(schema.dictationLesson.id, schema.dictationRun.lessonId))
    .where(eq(schema.dictationLesson.collectionId, collectionId))
    .groupBy(schema.dictationRun.lessonId);
  return new Map(counts.map(({ lessonId, runs }) => [lessonId, runs]));
}
