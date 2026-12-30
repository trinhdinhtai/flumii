import { randomUUID } from "node:crypto";
import { and, asc, count, eq, inArray, lte } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { getLearner } from "./daily-review";
import {
  exerciseToDo,
  markAnswer,
  shuffleFor,
  type GrammarAnswer,
  type GrammarAnswered,
  type GrammarExerciseToDo,
} from "./grammar-answer";
import { addDays, localDate } from "./time";
import { XP_PER_GRAMMAR_REVIEW_EXERCISE } from "./xp-rules";

/**
 * The days a Grammar Exercise answered wrong comes back after: the first,
 * then the next each time it is answered right in Grammar Review. Right
 * after the last, it is learned (ADR 0018).
 */
const REVIEW_AFTER_DAYS = [1, 3, 7, 16];

/** The most exercises one Grammar Review asks. */
const REVIEW_EXERCISES = 8;

/** What a Learner is asked in Grammar Review now. */
export type GrammarReviewToDo = {
  /** How many exercises are due, those asked now among them. */
  due: number;
  /** The exercises asked now, the longest overdue first; none when none is due. */
  exercises: GrammarExerciseToReview[];
};

/** A Grammar Exercise as Grammar Review asks it. `showingId` names this showing of it, for its answer to be marked by. */
export type GrammarExerciseToReview = GrammarExerciseToDo & { showingId: string };

/** How an answer in Grammar Review went, and the XP (lá) it earned. */
export type GrammarReviewResult = GrammarAnswered & { xp: number };

/**
 * Thrown when a Learner answers in Grammar Review an exercise as it is not
 * asked any more: it was answered since, here or on another device, or an
 * Operator removed it or changed its answer.
 */
export class GrammarReviewStaleError extends Error {
  constructor() {
    super("This Grammar Exercise was answered, changed or removed since it was shown");
    this.name = "GrammarReviewStaleError";
  }
}

/** The Grammar Review of Learners: the Grammar Exercises they answered wrong, asked again. */
export function grammarReviews({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /** How many Grammar Exercises are due in the Learner's Grammar Review now. */
    async grammarReviewDue(learnerId: string): Promise<number> {
      const learner = await getLearner(db, learnerId);
      return countDue(db, learnerId, localDate(clock.now(), learner.timezone));
    },

    /**
     * The exercises due in the Learner's Grammar Review to answer now. Each
     * keeps the order its options, pieces or right halves are shown in
     * until it is answered, so opened again it reads the same.
     */
    async startGrammarReview(learnerId: string): Promise<GrammarReviewToDo> {
      return db.transaction(async (tx) => {
        const { timezone } = await lockLearner(tx, learnerId);
        const today = localDate(clock.now(), timezone);
        // Locked, and before the exercises are read, so no Operator changes one until how it is shown is kept.
        const lessons = await tx
          .select({ id: schema.grammarLesson.id })
          .from(schema.grammarLesson)
          .where(
            inArray(
              schema.grammarLesson.id,
              tx
                .select({ id: schema.grammarExercise.lessonId })
                .from(schema.grammarReview)
                .innerJoin(schema.grammarExercise, eq(schema.grammarExercise.id, schema.grammarReview.exerciseId))
                .where(and(eq(schema.grammarReview.learnerId, learnerId), lte(schema.grammarReview.dueOn, today))),
            ),
          )
          .for("share");
        if (lessons.length === 0) return { due: 0, exercises: [] };
        const rows = await tx
          .select({
            id: schema.grammarExercise.id,
            prompt: schema.grammarExercise.prompt,
            data: schema.grammarExercise.data,
            explanation: schema.grammarExercise.explanation,
            showing: schema.grammarReview.showing,
          })
          .from(schema.grammarReview)
          .innerJoin(schema.grammarExercise, eq(schema.grammarExercise.id, schema.grammarReview.exerciseId))
          .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarExercise.lessonId))
          .where(and(isDue(learnerId, today), inArray(schema.grammarLesson.id, lessons.map(({ id }) => id))))
          .orderBy(
            asc(schema.grammarReview.dueOn),
            asc(schema.grammarReview.answeredAt),
            asc(schema.grammarReview.exerciseId),
          )
          .limit(REVIEW_EXERCISES);
        const exercises = [];
        for (const { showing: kept, ...exercise } of rows) {
          const showing = kept ?? { id: randomUUID(), shuffle: shuffleFor(exercise.data) ?? [] };
          if (!kept) await tx.update(schema.grammarReview).set({ showing }).where(isReviewOf(learnerId, exercise.id));
          exercises.push({ ...exerciseToDo(exercise, showing.shuffle, undefined), showingId: showing.id });
        }
        return { due: await countDue(tx, learnerId, today), exercises };
      });
    },

    /**
     * Answers the exercise `exerciseId` as the Learner's Grammar Review
     * showed it in `showingId`, tells how it went and earns XP, right or
     * wrong. Right, it comes back later than the last time, or is learned;
     * wrong, it starts over. Throws GrammarReviewStaleError when that is no
     * longer how it is asked, as once answered; null, with nothing saved,
     * when its lesson is no longer published.
     */
    async answerGrammarReview(
      learnerId: string,
      exerciseId: string,
      showingId: string,
      answer: GrammarAnswer,
    ): Promise<GrammarReviewResult | null> {
      return db.transaction(async (tx) => {
        // Locked like the other actions that award XP, and so an answer given twice at once counts once.
        const { timezone } = await lockLearner(tx, learnerId);
        const [review] = await tx
          .select({ rights: schema.grammarReview.rights, showing: schema.grammarReview.showing })
          .from(schema.grammarReview)
          .where(isReviewOf(learnerId, exerciseId))
          .for("update");
        if (review?.showing?.id !== showingId) throw new GrammarReviewStaleError();
        // Read once the review is locked: an Operator changing the exercise waits for it.
        const [exercise] = await tx
          .select({
            id: schema.grammarExercise.id,
            prompt: schema.grammarExercise.prompt,
            data: schema.grammarExercise.data,
            explanation: schema.grammarExercise.explanation,
            state: schema.grammarLesson.state,
          })
          .from(schema.grammarExercise)
          .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarExercise.lessonId))
          .where(eq(schema.grammarExercise.id, exerciseId));
        if (exercise.state !== "published") return null;

        const { answered } = markAnswer(exercise, review.showing.shuffle, answer);
        const now = clock.now();
        if (answered.right) {
          const rights = review.rights + 1;
          const days = REVIEW_AFTER_DAYS.at(rights);
          await tx
            .update(schema.grammarReview)
            .set({
              rights,
              dueOn: days === undefined ? null : addDays(localDate(now, timezone), days),
              answeredAt: now,
              showing: null,
            })
            .where(isReviewOf(learnerId, exerciseId));
        } else await startReviewOver(tx, { id: learnerId, timezone }, exerciseId, now);
        const xp = XP_PER_GRAMMAR_REVIEW_EXERCISE;
        await tx.insert(schema.xpEntry).values({ learnerId, amount: xp, kind: "grammar", earnedAt: now });
        return { ...answered, xp };
      });
    },
  };
}

/** Makes an exercise the Learner just answered wrong due from the next day, whatever its Grammar Review was before. */
export async function startReviewOver(
  db: Db,
  learner: { id: string; timezone: string },
  exerciseId: string,
  now: Date,
) {
  const schedule = {
    rights: 0,
    dueOn: addDays(localDate(now, learner.timezone), REVIEW_AFTER_DAYS[0]),
    answeredAt: now,
    showing: null,
  };
  await db
    .insert(schema.grammarReview)
    .values({ learnerId: learner.id, exerciseId, ...schedule })
    .onConflictDoUpdate({ target: [schema.grammarReview.learnerId, schema.grammarReview.exerciseId], set: schedule });
}

/** The Learner, locked until the transaction ends. */
export async function lockLearner(db: Db, learnerId: string) {
  const [learner] = await db
    .select({ timezone: schema.learner.timezone })
    .from(schema.learner)
    .where(eq(schema.learner.id, learnerId))
    .for("update");
  if (!learner) throw new Error(`No Learner "${learnerId}"`);
  return learner;
}

async function countDue(db: Db, learnerId: string, today: string): Promise<number> {
  const [{ due }] = await db
    .select({ due: count() })
    .from(schema.grammarReview)
    .innerJoin(schema.grammarExercise, eq(schema.grammarExercise.id, schema.grammarReview.exerciseId))
    .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarExercise.lessonId))
    .where(isDue(learnerId, today));
  return due;
}

/** Whether a review of the Learner is due on `today`, their date, and its lesson published. */
function isDue(learnerId: string, today: string) {
  return and(
    eq(schema.grammarReview.learnerId, learnerId),
    lte(schema.grammarReview.dueOn, today),
    eq(schema.grammarLesson.state, "published"),
  );
}

function isReviewOf(learnerId: string, exerciseId: string) {
  return and(eq(schema.grammarReview.learnerId, learnerId), eq(schema.grammarReview.exerciseId, exerciseId));
}
