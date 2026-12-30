import { and, asc, count, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { exerciseToDo, type GrammarAnswer, type GrammarAnswered, type GrammarExerciseToDo } from "./grammar-answer";
import { drawPlacementExercises, PLACEMENT_EXERCISES_PER_LESSON } from "./grammar-draw";
import { GRAMMAR_LEVELS, type GrammarLevel } from "./grammar-lesson";
import { isPassingScore, PLACEMENT_PASS_PERCENT } from "./grammar-pass";
import { lockLearner } from "./grammar-review";
import {
  answerInRun,
  beginRun,
  GrammarRunCancelledError,
  random,
  readGrammarStandings,
  readHistory,
  readRunAnswers,
  readUnfinishedRun,
  type GrammarScore,
} from "./grammar-run";

/** The Placement Test of a level, for a Learner to begin or go on with. */
export type PlacementTestOffer = {
  level: GrammarLevel;
  /** How many exercises a new one has. */
  total: number;
  /** Whether the Learner has one with an answer, not completed. */
  underWay: boolean;
};

/** A Learner's Placement Test not completed yet, with its exercises in order. */
export type PlacementTestToDo = { runId: string; level: GrammarLevel; exercises: GrammarExerciseToDo[] };

/** A Placement Test just completed. */
export type PlacementTestCompleted = GrammarScore & {
  passed: boolean;
  /** How many lessons it shows the Learner knows, those completed left out; none when it does not pass. */
  known: number;
  /** The published lessons with an exercise answered wrong, neither completed nor known before, in the path's order. */
  toLearn: { slug: string; title: string }[];
};

/** How an answer went, and how the test went when it was the last exercise left. */
export type PlacementTestAnswerResult = GrammarAnswered & { completed: PlacementTestCompleted | null };

/** The Placement Tests of Learners. */
export function placementTests({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /** The Placement Test of each level that has published lessons to ask about, easiest first. */
    async placementTests(learnerId: string): Promise<PlacementTestOffer[]> {
      const [lessons, runs] = await Promise.all([
        db
          .select({ level: schema.grammarLesson.level })
          .from(schema.grammarLesson)
          .innerJoin(schema.grammarExercise, eq(schema.grammarExercise.lessonId, schema.grammarLesson.id))
          .where(eq(schema.grammarLesson.state, "published"))
          .groupBy(schema.grammarLesson.id)
          .having(gte(count(), PLACEMENT_EXERCISES_PER_LESSON)),
        db
          .selectDistinct({ level: schema.grammarRun.level })
          .from(schema.grammarRun)
          .innerJoin(schema.grammarAnswer, eq(schema.grammarAnswer.runId, schema.grammarRun.id))
          .where(
            and(
              eq(schema.grammarRun.learnerId, learnerId),
              isNotNull(schema.grammarRun.level),
              isNull(schema.grammarRun.completedAt),
            ),
          ),
      ]);
      return GRAMMAR_LEVELS.map((level) => ({
        level,
        total: lessons.filter((lesson) => lesson.level === level).length * PLACEMENT_EXERCISES_PER_LESSON,
        underWay: runs.some((run) => run.level === level),
      })).filter(({ total }) => total > 0);
    },

    /**
     * The Learner's Placement Test of `level` not completed yet, begun now
     * when they have none, with exercises drawPlacementExercises draws from
     * each of its published lessons. It stays so whatever is added later.
     * Null when there is no such level, or it has no lesson to ask about.
     */
    async startPlacementTest(learnerId: string, level: string): Promise<PlacementTestToDo | null> {
      if (!isLevel(level)) return null;
      const run = await db.transaction(async (tx) => {
        // Locked so no Operator removes an exercise while a test is begun with it.
        const lessons = await tx
          .select({ id: schema.grammarLesson.id })
          .from(schema.grammarLesson)
          .where(and(eq(schema.grammarLesson.state, "published"), eq(schema.grammarLesson.level, level)))
          .for("share");
        const underWay = await readUnfinishedRun(tx, learnerId, { level });
        if (underWay || lessons.length === 0) return underWay;

        const bank = await tx
          .select({
            id: schema.grammarExercise.id,
            lessonId: schema.grammarExercise.lessonId,
            kind: schema.grammarExercise.kind,
            difficulty: schema.grammarExercise.difficulty,
            data: schema.grammarExercise.data,
          })
          .from(schema.grammarExercise)
          .where(inArray(schema.grammarExercise.lessonId, lessons.map(({ id }) => id)));
        const banks = lessons.map(({ id }) => bank.filter(({ lessonId }) => lessonId === id));
        const exercises = drawPlacementExercises(banks, await readHistory(tx, learnerId, { level }), random);
        if (exercises.length === 0) return null;
        await beginRun(tx, { learnerId, level, startedAt: clock.now() }, exercises);
        return readUnfinishedRun(tx, learnerId, { level });
      });
      if (!run) return null;
      const answers = await readRunAnswers(db, run.id);

      return {
        runId: run.id,
        level,
        exercises: run.exercises.map((exercise) => exerciseToDo(exercise, run.shuffles[exercise.id], answers.get(exercise.id))),
      };
    },

    /**
     * Answers the exercise `exerciseId` in the Learner's Placement Test
     * `runId`, as answerGrammarExercise does one of a lesson's run, but one
     * answered wrong does not go to Grammar Review: the Learner may not have
     * learned it yet. The last exercise left completes the test, which earns
     * no XP. When it passes, each lesson with every exercise right becomes
     * known, unless completed. It goes on to its end even when a lesson is
     * hidden meanwhile. Throws GrammarRunCancelledError when the Learner has
     * no such test any more.
     */
    async answerPlacementTest(
      learnerId: string,
      runId: string,
      exerciseId: string,
      answer: GrammarAnswer,
    ): Promise<PlacementTestAnswerResult> {
      return db.transaction(async (tx) => {
        // Locked so a Grammar Run completed at once does not leave its lesson counted as known.
        await lockLearner(tx, learnerId);
        const [run] = await tx
          .select({
            id: schema.grammarRun.id,
            level: schema.grammarRun.level,
            exerciseIds: schema.grammarRun.exerciseIds,
            shuffles: schema.grammarRun.shuffles,
            completedAt: schema.grammarRun.completedAt,
          })
          .from(schema.grammarRun)
          .where(and(eq(schema.grammarRun.id, runId), eq(schema.grammarRun.learnerId, learnerId)))
          .for("update");
        if (!run?.level) throw new GrammarRunCancelledError();
        const now = clock.now();
        const { answered, score } = await answerInRun(tx, run, exerciseId, answer, now);
        if (!score) return { ...answered, completed: null };
        await tx
          .update(schema.grammarRun)
          .set({ completedAt: now, rightCount: score.right, exerciseCount: score.total })
          .where(eq(schema.grammarRun.id, runId));

        const passed = isPassingScore(score, PLACEMENT_PASS_PERCENT);
        const lessons = await readTestedLessons(tx, runId);
        const standings = await readGrammarStandings(tx, learnerId);
        const known = passed ? lessons.filter(({ id, allRight }) => allRight && !standings.get(id)?.completed) : [];
        if (known.length > 0) {
          await tx
            .insert(schema.grammarKnownLesson)
            .values(known.map(({ id }) => ({ learnerId, lessonId: id, knownAt: now })))
            .onConflictDoNothing();
        }
        const toLearn = lessons
          .filter(({ id, allRight, state }) => {
            const standing = standings.get(id);
            return !allRight && state === "published" && !standing?.completed && !standing?.known;
          })
          .map(({ slug, title }) => ({ slug, title }));
        return { ...answered, completed: { ...score, passed, known: known.length, toLearn } };
      });
    },
  };
}

function isLevel(level: string): level is GrammarLevel {
  return (GRAMMAR_LEVELS as readonly string[]).includes(level);
}

/** The lessons the test `runId` asked about, in the path's order, each with whether all its exercises were answered right. */
async function readTestedLessons(db: Db, runId: string) {
  const answers = await db
    .select({
      id: schema.grammarLesson.id,
      slug: schema.grammarLesson.slug,
      title: schema.grammarLesson.title,
      state: schema.grammarLesson.state,
      right: schema.grammarAnswer.right,
    })
    .from(schema.grammarAnswer)
    .innerJoin(schema.grammarExercise, eq(schema.grammarExercise.id, schema.grammarAnswer.exerciseId))
    .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarExercise.lessonId))
    .where(eq(schema.grammarAnswer.runId, runId))
    .orderBy(asc(schema.grammarLesson.level), asc(schema.grammarLesson.position));
  const lessons = new Map<string, Omit<(typeof answers)[number], "right"> & { allRight: boolean }>();
  for (const { right, ...lesson } of answers) {
    lessons.set(lesson.id, { ...lesson, allRight: right && (lessons.get(lesson.id)?.allRight ?? true) });
  }
  return [...lessons.values()];
}
