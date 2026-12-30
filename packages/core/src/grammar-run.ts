import { randomInt } from "node:crypto";
import { and, asc, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import {
  exerciseToDo,
  GrammarExerciseAnsweredError,
  markAnswer,
  shuffleFor,
  type GrammarAnswer,
  type GrammarAnswered,
  type GrammarExerciseToDo,
  type GrammarExerciseToMark,
} from "./grammar-answer";
import type { GrammarLevel } from "./grammar-lesson";
import { isPassingScore } from "./grammar-pass";
import { drawExercises, type GrammarRunHistory } from "./grammar-draw";
import { lockLearner, startReviewOver } from "./grammar-review";
import { grammarRunXp } from "./xp-rules";

/** A Learner's Grammar Run not completed yet, with the exercises it began with, in order. */
export type GrammarRunToDo = { runId: string; exercises: GrammarExerciseToDo[] };

/** A Grammar Run's score: how many exercises were answered right of how many there were. */
export type GrammarScore = { right: number; total: number };

/** A Grammar Run just completed: its score, and the XP (lá) completing it earned. */
export type GrammarRunCompleted = GrammarScore & {
  xp: number;
  /** Whether this run's score completes the lesson. */
  passed: boolean;
  /** Whether the Learner has completed the lesson, by this run or one before. */
  lessonCompleted: boolean;
};

/** How an answer went, and how the run went when it was the last exercise left. */
export type GrammarAnswerResult = GrammarAnswered & { completed: GrammarRunCompleted | null };

/**
 * Thrown when a Learner answers in a Grammar Run they no longer have: one
 * cancelled when an Operator changed the lesson's exercises.
 */
export class GrammarRunCancelledError extends Error {
  constructor() {
    super("This Grammar Run was cancelled, or is not this Learner's");
    this.name = "GrammarRunCancelledError";
  }
}

/** The Grammar Runs of Learners. */
export function grammarRuns({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * The Learner's Grammar Run of the published lesson `slug` not completed
     * yet, begun now when they have none: their first, or a new one to do
     * the lesson again. A new run is made of exercises drawExercises draws
     * from the lesson's bank, and stays so whatever is added later; it
     * shuffles each one's options, pieces or right halves, and keeps that order.
     * Null when the lesson is not published or has no exercises to draw.
     */
    async startGrammarRun(learnerId: string, slug: string): Promise<GrammarRunToDo | null> {
      const run = await db.transaction(async (tx) => {
        // Locked so no Operator removes an exercise while a run is begun with it.
        const [lesson] = await tx
          .select({ id: schema.grammarLesson.id })
          .from(schema.grammarLesson)
          .where(and(eq(schema.grammarLesson.slug, slug), eq(schema.grammarLesson.state, "published")))
          .for("share");
        if (!lesson) return null;
        const underWay = await readUnfinishedRun(tx, learnerId, { lessonId: lesson.id });
        if (underWay) return underWay;

        const bank = await tx
          .select({
            id: schema.grammarExercise.id,
            kind: schema.grammarExercise.kind,
            difficulty: schema.grammarExercise.difficulty,
            data: schema.grammarExercise.data,
          })
          .from(schema.grammarExercise)
          .where(eq(schema.grammarExercise.lessonId, lesson.id));
        const exercises = drawExercises(bank, await readHistory(tx, learnerId, { lessonId: lesson.id }), random);
        if (exercises.length === 0) return null;
        await beginRun(tx, { learnerId, lessonId: lesson.id, startedAt: clock.now() }, exercises);
        return readUnfinishedRun(tx, learnerId, { lessonId: lesson.id });
      });
      if (!run) return null;
      const answers = await readRunAnswers(db, run.id);

      return {
        runId: run.id,
        exercises: run.exercises.map((exercise) => exerciseToDo(exercise, run.shuffles[exercise.id], answers.get(exercise.id))),
      };
    },

    /**
     * Answers the exercise `exerciseId` in the Learner's Grammar Run
     * `runId`, and tells how it went. Answered wrong, it is due in Grammar
     * Review the next day. Answering the last exercise left
     * completes the run with its score, which completes the lesson when it
     * passes, and earns XP once, passed or not: half when the Learner had
     * completed a run of the lesson before. Throws
     * GrammarExerciseAnsweredError when the exercise is answered already;
     * null, with nothing saved, when the lesson is no longer published.
     */
    async answerGrammarExercise(
      learnerId: string,
      runId: string,
      exerciseId: string,
      answer: GrammarAnswer,
    ): Promise<GrammarAnswerResult | null> {
      return db.transaction(async (tx) => {
        // Locked like the other actions that award XP, so none races the XP conversion.
        const { timezone } = await lockLearner(tx, learnerId);
        // Locked so answers given at once, from two devices too, complete it once.
        const [run] = await tx
          .select({
            lessonId: schema.grammarLesson.id,
            exerciseIds: schema.grammarRun.exerciseIds,
            shuffles: schema.grammarRun.shuffles,
            completedAt: schema.grammarRun.completedAt,
            state: schema.grammarLesson.state,
          })
          .from(schema.grammarRun)
          .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarRun.lessonId))
          .where(and(eq(schema.grammarRun.id, runId), eq(schema.grammarRun.learnerId, learnerId)))
          .for("update", { of: schema.grammarRun });
        // An Operator cancels the runs under way when a lesson's exercises change.
        if (!run) throw new GrammarRunCancelledError();
        if (run.state !== "published") return null;
        const now = clock.now();
        const { answered, score } = await answerInRun(tx, { id: runId, ...run }, exerciseId, answer, now);
        if (!answered.right) await startReviewOver(tx, { id: learnerId, timezone }, exerciseId, now);
        if (!score) return { ...answered, completed: null };
        const completedBefore = await tx
          .select({ passed: schema.grammarRun.passed })
          .from(schema.grammarRun)
          .where(
            and(
              eq(schema.grammarRun.learnerId, learnerId),
              eq(schema.grammarRun.lessonId, run.lessonId),
              isNotNull(schema.grammarRun.completedAt),
            ),
          );
        const passed = isPassingScore(score);
        const lessonCompleted = passed || completedBefore.some(completesLesson);
        const xp = grammarRunXp(score, completedBefore.length > 0);
        await tx
          .update(schema.grammarRun)
          .set({ completedAt: now, rightCount: score.right, exerciseCount: score.total, passed })
          .where(eq(schema.grammarRun.id, runId));
        await tx.insert(schema.xpEntry).values({ learnerId, amount: xp, kind: "grammar", earnedAt: now });
        return { ...answered, completed: { ...score, xp, passed, lessonCompleted } };
      });
    },
  };
}

/** A run as answering in it needs it, locked. */
type RunToAnswer = { id: string } & Pick<typeof schema.grammarRun.$inferSelect, "exerciseIds" | "shuffles" | "completedAt">;

/**
 * Begins a run of `exercises`, in that order, shuffling what each shuffles.
 * Does nothing when another tab has begun one meanwhile, which is then the run.
 */
export async function beginRun(
  db: Db,
  run: Pick<typeof schema.grammarRun.$inferInsert, "learnerId" | "lessonId" | "mix" | "level" | "startedAt">,
  exercises: readonly Pick<GrammarExerciseToMark, "id" | "data">[],
) {
  await db
    .insert(schema.grammarRun)
    .values({
      ...run,
      exerciseIds: exercises.map(({ id }) => id),
      shuffles: Object.fromEntries(
        exercises.flatMap(({ id, data }) => {
          const shuffle = shuffleFor(data);
          return shuffle ? [[id, shuffle]] : [];
        }),
      ),
    })
    .onConflictDoNothing();
}

/**
 * Saves the Learner's answer to the exercise `exerciseId` in `run`, and
 * tells how it went, with the run's score when it was the last exercise
 * left. Whether one answered wrong goes to Grammar Review is the caller's
 * to do. Throws GrammarExerciseAnsweredError when the exercise is answered already. Call
 * it in a transaction with the run locked, so answers given at once, from
 * two devices too, complete it once.
 */
export async function answerInRun(
  db: Db,
  run: RunToAnswer,
  exerciseId: string,
  answer: GrammarAnswer,
  now: Date,
) {
  if (run.completedAt) throw new GrammarExerciseAnsweredError();
  const exercises = await readRunExercises(db, run.exerciseIds);
  const exercise = exercises.find(({ id }) => id === exerciseId);
  if (!exercise) throw new Error(`No Grammar Exercise "${exerciseId}" in this Grammar Run`);
  const { kept, answered } = markAnswer(exercise, run.shuffles[exerciseId], answer);

  const saved = await db
    .insert(schema.grammarAnswer)
    .values({ runId: run.id, exerciseId, ...kept, answeredAt: now })
    .onConflictDoNothing()
    .returning({ runId: schema.grammarAnswer.runId });
  if (saved.length === 0) throw new GrammarExerciseAnsweredError();

  const [{ done, right }] = await db
    .select({
      done: count(),
      right: sql<number>`count(*) filter (where ${schema.grammarAnswer.right})`.mapWith(Number),
    })
    .from(schema.grammarAnswer)
    .where(eq(schema.grammarAnswer.runId, run.id));
  const score: GrammarScore | null = done < exercises.length ? null : { right, total: exercises.length };
  return { exercise, answered, score };
}

/** The answers given in the run `runId`, by Grammar Exercise id. */
export async function readRunAnswers(db: Db, runId: string) {
  const answers = await db.select().from(schema.grammarAnswer).where(eq(schema.grammarAnswer.runId, runId));
  return new Map(answers.map((answer) => [answer.exerciseId, answer]));
}

/** The Grammar Exercises `ids`, in that order. */
async function readRunExercises(db: Db, ids: string[]) {
  const rows = await db
    .select({
      id: schema.grammarExercise.id,
      prompt: schema.grammarExercise.prompt,
      data: schema.grammarExercise.data,
      explanation: schema.grammarExercise.explanation,
      point: schema.grammarExercise.point,
    })
    .from(schema.grammarExercise)
    .where(inArray(schema.grammarExercise.id, ids));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** What a run is of: a lesson, a group of Grammar Points by its code, or, for a Placement Test, a level. */
type RunSubject = { lessonId: string } | { mix: string } | { level: GrammarLevel };

/** Whether a run is of `of`. */
function isRunOf(of: RunSubject) {
  if ("mix" in of) return eq(schema.grammarRun.mix, of.mix);
  if ("level" in of) return eq(schema.grammarRun.level, of.level);
  return eq(schema.grammarRun.lessonId, of.lessonId);
}

/** The Learner's run of `of` not completed, with its exercises in order; null when they have none. */
export async function readUnfinishedRun(db: Db, learnerId: string, of: RunSubject) {
  const [run] = await db
    .select({
      id: schema.grammarRun.id,
      exerciseIds: schema.grammarRun.exerciseIds,
      shuffles: schema.grammarRun.shuffles,
    })
    .from(schema.grammarRun)
    .where(
      and(
        eq(schema.grammarRun.learnerId, learnerId),
        isRunOf(of),
        isNull(schema.grammarRun.completedAt),
      ),
    );
  return run ? { ...run, exercises: await readRunExercises(db, run.exerciseIds) } : null;
}

/** What the Learner's completed runs tell of the exercises they have met, in any run, for a new one of `of`. */
export async function readHistory(db: Db, learnerId: string, of: RunSubject): Promise<GrammarRunHistory> {
  const runs = await db
    .select({
      own: sql<boolean>`${isRunOf(of)} is true`,
      exerciseIds: schema.grammarRun.exerciseIds,
      completedAt: schema.grammarRun.completedAt,
    })
    .from(schema.grammarRun)
    .where(and(eq(schema.grammarRun.learnerId, learnerId), isNotNull(schema.grammarRun.completedAt)))
    .orderBy(asc(schema.grammarRun.completedAt));
  const own = runs.filter((run) => run.own);
  return {
    first: own.length === 0,
    // Oldest first, so the last time an exercise was met is the one kept.
    metAt: new Map(runs.flatMap(({ exerciseIds, completedAt }) => exerciseIds.map((id) => [id, completedAt!]))),
    previous: new Set(own.at(-1)?.exerciseIds),
  };
}

/** A random number from 0 up to 1. */
export function random(): number {
  return randomInt(2 ** 32) / 2 ** 32;
}

/**
 * Where a Learner is with a Grammar Lesson: not begun; a run with an answer
 * not completed; no run under way, and the lesson completed; or the same,
 * but with no run that completes it yet.
 */
export type GrammarLessonStatus = "not-started" | "in-progress" | "practiced" | "completed";

/** How a Learner stands with a Grammar Lesson. */
export type GrammarStanding = {
  status: GrammarLessonStatus;
  /** Whether they have completed the lesson, which a run under way again does not undo. */
  completed: boolean;
  /** Whether they showed they know the lesson in a Placement Test, and have not completed it. */
  known: boolean;
  /** The best score of their completed runs; null when none is. */
  best: GrammarScore | null;
};

/** How a Learner stands with a Grammar Lesson they have no Grammar Run of and have not shown they know. */
export const NOT_STARTED: GrammarStanding = { status: "not-started", completed: false, known: false, best: null };

/**
 * How the Learner stands with each Grammar Lesson they have a Grammar Run
 * of or have shown they know, by lesson id. A run not completed counts as under way once it has an
 * answer: opening the exercises alone begins nothing.
 */
export async function readGrammarStandings(db: Db, learnerId: string): Promise<Map<string, GrammarStanding>> {
  const runs = await db
    .select({
      lessonId: schema.grammarLesson.id,
      completedAt: schema.grammarRun.completedAt,
      right: schema.grammarRun.rightCount,
      total: schema.grammarRun.exerciseCount,
      passed: schema.grammarRun.passed,
      answers: count(schema.grammarAnswer.exerciseId),
    })
    .from(schema.grammarRun)
    // Leaves out Mixed Grammar Runs and Placement Tests, which are of no lesson.
    .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarRun.lessonId))
    .leftJoin(schema.grammarAnswer, eq(schema.grammarAnswer.runId, schema.grammarRun.id))
    .where(eq(schema.grammarRun.learnerId, learnerId))
    .groupBy(schema.grammarRun.id, schema.grammarLesson.id);
  const standings = new Map<string, GrammarStanding>();
  for (const run of runs) {
    const standing = standings.get(run.lessonId) ?? { ...NOT_STARTED };
    if (run.completedAt) {
      const score = { right: run.right ?? 0, total: run.total ?? 0 };
      if (!standing.best || better(score, standing.best)) standing.best = score;
      if (completesLesson(run)) standing.completed = true;
      if (standing.status !== "in-progress") standing.status = standing.completed ? "completed" : "practiced";
    } else if (run.answers > 0) standing.status = "in-progress";
    standings.set(run.lessonId, standing);
  }
  const known = await db
    .select({ lessonId: schema.grammarKnownLesson.lessonId })
    .from(schema.grammarKnownLesson)
    .where(eq(schema.grammarKnownLesson.learnerId, learnerId));
  for (const { lessonId } of known) {
    const standing = standings.get(lessonId) ?? NOT_STARTED;
    if (!standing.completed) standings.set(lessonId, { ...standing, known: true });
  }
  return standings;
}

/** Whether a completed run completes its lesson; `passed` is null when the app of the release before the pass mark saved it. */
function completesLesson({ passed }: { passed: boolean | null }): boolean {
  return passed ?? true;
}

/** Whether `a` is a better score than `b`: more right of all, then more right. */
export function better(a: GrammarScore, b: GrammarScore): boolean {
  const difference = a.right * b.total - b.right * a.total;
  return difference > 0 || (difference === 0 && a.right > b.right);
}
