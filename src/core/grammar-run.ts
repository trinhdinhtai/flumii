import { randomInt } from "node:crypto";
import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";

/** What a Learner answers to a multiple choice Grammar Exercise: the option chosen, as shown to them, from 0. */
export type GrammarAnswer = { kind: "choice"; option: number };

/** How an answered Grammar Exercise went, its options numbered as shown to the Learner. */
export type GrammarAnswered = {
  chosen: number;
  right: boolean;
  /** The right option. */
  answer: number;
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** A Grammar Exercise in a Learner's Grammar Run, its options in the order the run shows them. */
export type GrammarExerciseToDo = {
  id: string;
  kind: "choice";
  prompt: string;
  options: string[];
  /** How it went; null until answered. */
  answered: GrammarAnswered | null;
};

/** A Learner's Grammar Run not completed yet, with every exercise of the lesson in order. */
export type GrammarRunToDo = { runId: string; exercises: GrammarExerciseToDo[] };

/** A Grammar Run's score: how many exercises were answered right of how many there were. */
export type GrammarScore = { right: number; total: number };

/** How an answer went, and the run's score when it was the last exercise left. */
export type GrammarAnswerResult = GrammarAnswered & { completed: GrammarScore | null };

/** Thrown when an exercise already answered in a Grammar Run is answered again. */
export class GrammarExerciseAnsweredError extends Error {
  constructor() {
    super("This Grammar Exercise is already answered in this Grammar Run");
    this.name = "GrammarExerciseAnsweredError";
  }
}

/** The Grammar Runs of Learners. */
export function grammarRuns({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * The Learner's Grammar Run of the published lesson `slug` not completed
     * yet, begun now when they have none: their first, or a new one to do
     * the lesson again. A new run shuffles each exercise's options and keeps
     * that order. Null when the lesson is not published or has no exercises.
     */
    async startGrammarRun(learnerId: string, slug: string): Promise<GrammarRunToDo | null> {
      const [lesson] = await db
        .select({ id: schema.grammarLesson.id })
        .from(schema.grammarLesson)
        .where(and(eq(schema.grammarLesson.slug, slug), eq(schema.grammarLesson.state, "published")));
      if (!lesson) return null;
      const exercises = await readExercises(db, lesson.id);
      if (exercises.length === 0) return null;

      // Does nothing when the Learner has a run not completed, begun from another tab too.
      await db
        .insert(schema.grammarRun)
        .values({
          learnerId,
          lessonId: lesson.id,
          shuffles: Object.fromEntries(exercises.map(({ id, data }) => [id, shuffled(data.options.length)])),
          startedAt: clock.now(),
        })
        .onConflictDoNothing();
      const [run] = await db
        .select({ id: schema.grammarRun.id, shuffles: schema.grammarRun.shuffles })
        .from(schema.grammarRun)
        .where(unfinishedRun(learnerId, lesson.id));
      const answers = new Map(
        (await db.select().from(schema.grammarAnswer).where(eq(schema.grammarAnswer.runId, run.id))).map((answer) => [
          answer.exerciseId,
          answer,
        ]),
      );

      return {
        runId: run.id,
        exercises: exercises.map((exercise) => {
          const order = orderOf(run.shuffles, exercise);
          const answer = answers.get(exercise.id);
          return {
            id: exercise.id,
            kind: exercise.kind,
            prompt: exercise.prompt,
            options: order.map((i) => exercise.data.options[i]),
            answered: answer ? answered(order, exercise, answer.answer.option, answer.right) : null,
          };
        }),
      };
    },

    /**
     * Answers the exercise `exerciseId` in the Learner's Grammar Run
     * `runId`, and tells how it went. Answering the last exercise left
     * completes the run with its score, whatever it is. Throws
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
        // Locked so answers given at once, from two devices too, complete it once.
        const [run] = await tx
          .select({
            lessonId: schema.grammarRun.lessonId,
            shuffles: schema.grammarRun.shuffles,
            completedAt: schema.grammarRun.completedAt,
            state: schema.grammarLesson.state,
          })
          .from(schema.grammarRun)
          .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarRun.lessonId))
          .where(and(eq(schema.grammarRun.id, runId), eq(schema.grammarRun.learnerId, learnerId)))
          .for("update", { of: schema.grammarRun });
        if (!run) throw new Error(`No Grammar Run "${runId}" of this Learner`);
        if (run.state !== "published") return null;
        if (run.completedAt) throw new GrammarExerciseAnsweredError();
        const exercises = await readExercises(tx, run.lessonId);
        const exercise = exercises.find(({ id }) => id === exerciseId);
        if (!exercise) throw new Error(`No Grammar Exercise "${exerciseId}" in this Grammar Run`);
        const order = orderOf(run.shuffles, exercise);
        if (!Number.isInteger(answer.option) || answer.option < 0 || answer.option >= order.length) {
          throw new Error(`No option ${answer.option} in this Grammar Exercise`);
        }

        const option = order[answer.option];
        const right = option === exercise.data.answer;
        const now = clock.now();
        const saved = await tx
          .insert(schema.grammarAnswer)
          .values({ runId, exerciseId, answer: { kind: "choice", option }, right, answeredAt: now })
          .onConflictDoNothing()
          .returning({ runId: schema.grammarAnswer.runId });
        if (saved.length === 0) throw new GrammarExerciseAnsweredError();

        const result = answered(order, exercise, option, right);
        const [{ done, rights }] = await tx
          .select({
            done: count(),
            rights: sql<number>`count(*) filter (where ${schema.grammarAnswer.right})`.mapWith(Number),
          })
          .from(schema.grammarAnswer)
          .where(eq(schema.grammarAnswer.runId, runId));
        if (done < exercises.length) return { ...result, completed: null };
        await tx
          .update(schema.grammarRun)
          .set({ completedAt: now, rightCount: rights, exerciseCount: exercises.length })
          .where(eq(schema.grammarRun.id, runId));
        return { ...result, completed: { right: rights, total: exercises.length } };
      });
    },
  };
}

type Exercise = Awaited<ReturnType<typeof readExercises>>[number];

function readExercises(db: Db, lessonId: string) {
  return db
    .select({
      id: schema.grammarExercise.id,
      kind: schema.grammarExercise.kind,
      prompt: schema.grammarExercise.prompt,
      data: schema.grammarExercise.data,
      explanation: schema.grammarExercise.explanation,
    })
    .from(schema.grammarExercise)
    .where(eq(schema.grammarExercise.lessonId, lessonId))
    .orderBy(asc(schema.grammarExercise.position));
}

function unfinishedRun(learnerId: string, lessonId: string) {
  return and(
    eq(schema.grammarRun.learnerId, learnerId),
    eq(schema.grammarRun.lessonId, lessonId),
    isNull(schema.grammarRun.completedAt),
  );
}

/** The numbers 0 to `n` - 1 in a random order. */
function shuffled(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * The order a run shows the options of `exercise` in, as indexes into
 * them. One the run kept no order for, or one that no longer fits it,
 * shows them as written.
 */
function orderOf(shuffles: Record<string, number[]>, exercise: Exercise): number[] {
  const kept = shuffles[exercise.id];
  const n = exercise.data.options.length;
  if (kept?.length === n && new Set(kept).size === n && kept.every((i) => i >= 0 && i < n)) return kept;
  return Array.from({ length: n }, (_, i) => i);
}

/** How `exercise` went with `option`, as written, chosen; numbered as `order` shows them. */
function answered(order: number[], exercise: Exercise, option: number, right: boolean): GrammarAnswered {
  return {
    chosen: order.indexOf(option),
    right,
    answer: order.indexOf(exercise.data.answer),
    explanation: exercise.explanation,
  };
}

/** Where a Learner is with a Grammar Lesson: not begun, a run with an answer not completed, or completed at least once. */
export type GrammarLessonStatus = "not-started" | "in-progress" | "completed";

/** How a Learner stands with a Grammar Lesson. */
export type GrammarStanding = {
  status: GrammarLessonStatus;
  /** The best score of their completed runs; null when none is. */
  best: GrammarScore | null;
};

/**
 * How the Learner stands with each Grammar Lesson they have a Grammar Run
 * of, by lesson id. A run not completed counts as under way once it has an
 * answer: opening the exercises alone begins nothing.
 */
export async function readGrammarStandings(db: Db, learnerId: string): Promise<Map<string, GrammarStanding>> {
  const runs = await db
    .select({
      lessonId: schema.grammarRun.lessonId,
      completedAt: schema.grammarRun.completedAt,
      right: schema.grammarRun.rightCount,
      total: schema.grammarRun.exerciseCount,
      answers: count(schema.grammarAnswer.exerciseId),
    })
    .from(schema.grammarRun)
    .leftJoin(schema.grammarAnswer, eq(schema.grammarAnswer.runId, schema.grammarRun.id))
    .where(eq(schema.grammarRun.learnerId, learnerId))
    .groupBy(schema.grammarRun.id);
  const standings = new Map<string, GrammarStanding>();
  for (const run of runs) {
    const standing = standings.get(run.lessonId) ?? { status: "not-started", best: null };
    if (run.completedAt) {
      const score = { right: run.right ?? 0, total: run.total ?? 0 };
      if (!standing.best || better(score, standing.best)) standing.best = score;
      if (standing.status === "not-started") standing.status = "completed";
    } else if (run.answers > 0) standing.status = "in-progress";
    standings.set(run.lessonId, standing);
  }
  return standings;
}

/** Whether `a` is a better score than `b`: more right of all, then more right. */
function better(a: GrammarScore, b: GrammarScore): boolean {
  const difference = a.right * b.total - b.right * a.total;
  return difference > 0 || (difference === 0 && a.right > b.right);
}
