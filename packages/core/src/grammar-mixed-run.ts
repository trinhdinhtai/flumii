import { and, arrayOverlaps, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { exerciseToDo, type GrammarAnswer, type GrammarAnswered, type GrammarExerciseToDo } from "./grammar-answer";
import { drawMixedExercises, MIXED_RUN_MIN_DIFFICULTY } from "./grammar-draw";
import { GRAMMAR_MIXES, grammarMix } from "./grammar-mix";
import { grammarPointName } from "./grammar-point";
import { lockLearner, startReviewOver } from "./grammar-review";
import {
  answerInRun,
  beginRun,
  better,
  GrammarRunCancelledError,
  random,
  readGrammarStandings,
  readHistory,
  readRunAnswers,
  readUnfinishedRun,
  type GrammarScore,
} from "./grammar-run";
import { grammarRunXp } from "./xp-rules";

/**
 * A Grammar Exercise as a Mixed Grammar Run asks it, with the name of the
 * Grammar Point it is about: null until answered, as telling that apart is
 * what the run is for.
 */
export type MixedGrammarExerciseToDo = GrammarExerciseToDo & { point: string | null };

/** A Learner's Mixed Grammar Run not completed yet: the name of its group of Grammar Points, and its exercises in order. */
export type MixedGrammarRunToDo = { runId: string; name: string; exercises: MixedGrammarExerciseToDo[] };

/** A group of Grammar Points a Learner can do a Mixed Grammar Run of, with how they stand with it. */
export type GrammarMixToDo = {
  code: string;
  name: string;
  /** Whether the Learner has completed, or knows, a lesson that teaches each of its Grammar Points. */
  suggested: boolean;
  /** Whether they have a run of it with an answer, not completed. */
  underWay: boolean;
  /** The best score of their completed runs of it; null when none is. */
  best: GrammarScore | null;
};

/** A Mixed Grammar Run just completed: its score, the best the Learner has of its group, and the XP (lá) it earned. */
export type MixedGrammarRunCompleted = GrammarScore & { best: GrammarScore; xp: number };

/** How an answer went, with the name of the Grammar Point it was about, and how the run went when it was the last exercise left. */
export type MixedGrammarAnswerResult = GrammarAnswered & {
  point: string | null;
  completed: MixedGrammarRunCompleted | null;
};

/** Whether a Mixed Grammar Run may have an exercise, by its difficulty. */
const isHardEnough = gte(schema.grammarExercise.difficulty, MIXED_RUN_MIN_DIFFICULTY);

/** The Mixed Grammar Runs of Learners. */
export function mixedGrammarRuns({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * The groups the Learner can do a Mixed Grammar Run of now: those whose
     * every Grammar Point has an exercise to draw. The suggested ones come
     * first, each part in the catalogue's order.
     */
    async grammarMixes(learnerId: string): Promise<GrammarMixToDo[]> {
      const [drawable, lessons, standings, bests, underWay] = await Promise.all([
        db
          .selectDistinct({ point: schema.grammarExercise.point })
          .from(schema.grammarExercise)
          .innerJoin(schema.grammarLesson, eq(schema.grammarLesson.id, schema.grammarExercise.lessonId))
          .where(and(eq(schema.grammarLesson.state, "published"), isHardEnough)),
        db
          .select({ id: schema.grammarLesson.id, points: schema.grammarLesson.points })
          .from(schema.grammarLesson)
          .where(eq(schema.grammarLesson.state, "published")),
        readGrammarStandings(db, learnerId),
        readBestScores(db, learnerId),
        readMixesUnderWay(db, learnerId),
      ]);
      const toDraw = new Set(drawable.map(({ point }) => point));
      const done = lessons.filter(({ id }) => standings.get(id)?.completed || standings.get(id)?.known);
      const learned = new Set(done.flatMap(({ points }) => points));
      const mixes = GRAMMAR_MIXES.filter(({ points }) => points.every((point) => toDraw.has(point))).map(
        ({ code, name, points }) => ({
          code,
          name,
          suggested: points.every((point) => learned.has(point)),
          underWay: underWay.has(code),
          best: bests.get(code) ?? null,
        }),
      );
      return mixes.toSorted((a, b) => Number(b.suggested) - Number(a.suggested));
    },

    /**
     * The Learner's Mixed Grammar Run of the group `code` not completed yet,
     * begun now when they have none, with exercises drawMixedExercises draws
     * from the published lessons that teach its Grammar Points. It stays so
     * whatever is added later. Null when there is no such group, or one of
     * its Grammar Points has no exercise to draw.
     */
    async startMixedGrammarRun(learnerId: string, code: string): Promise<MixedGrammarRunToDo | null> {
      const mix = grammarMix(code);
      if (!mix) return null;
      const run = await db.transaction(async (tx) => {
        // Locked so no Operator removes an exercise while a run is begun with it.
        const lessons = await tx
          .select({ id: schema.grammarLesson.id })
          .from(schema.grammarLesson)
          .where(and(eq(schema.grammarLesson.state, "published"), arrayOverlaps(schema.grammarLesson.points, [...mix.points])))
          .for("share");
        const underWay = await readUnfinishedRun(tx, learnerId, { mix: code });
        if (underWay || lessons.length === 0) return underWay;

        const bank = await tx
          .select({
            id: schema.grammarExercise.id,
            kind: schema.grammarExercise.kind,
            difficulty: schema.grammarExercise.difficulty,
            data: schema.grammarExercise.data,
            point: schema.grammarExercise.point,
          })
          .from(schema.grammarExercise)
          .where(
            and(
              inArray(schema.grammarExercise.lessonId, lessons.map(({ id }) => id)),
              inArray(schema.grammarExercise.point, [...mix.points]),
              isHardEnough,
            ),
          );
        const banks = mix.points.map((point) => bank.filter((exercise) => exercise.point === point));
        if (banks.some(({ length }) => length === 0)) return null;
        const exercises = drawMixedExercises(banks, await readHistory(tx, learnerId, { mix: code }), random);
        await beginRun(tx, { learnerId, mix: code, startedAt: clock.now() }, exercises);
        return readUnfinishedRun(tx, learnerId, { mix: code });
      });
      if (!run) return null;
      const answers = await readRunAnswers(db, run.id);

      return {
        runId: run.id,
        name: mix.name,
        exercises: run.exercises.map((exercise) => {
          const answer = answers.get(exercise.id);
          return { ...exerciseToDo(exercise, run.shuffles[exercise.id], answer), point: answer ? pointName(exercise) : null };
        }),
      };
    },

    /**
     * Answers the exercise `exerciseId` in the Learner's Mixed Grammar Run
     * `runId`, as answerGrammarExercise does one of a lesson's run. The last
     * exercise left completes the run, which earns half the XP and completes
     * no Grammar Lesson. A run goes on to its end even when a lesson it drew
     * from is hidden meanwhile. Throws GrammarRunCancelledError when the
     * Learner has no such run any more.
     */
    async answerMixedGrammarExercise(
      learnerId: string,
      runId: string,
      exerciseId: string,
      answer: GrammarAnswer,
    ): Promise<MixedGrammarAnswerResult> {
      return db.transaction(async (tx) => {
        // Locked like the other actions that award XP, so none races the XP conversion.
        const { timezone } = await lockLearner(tx, learnerId);
        const [run] = await tx
          .select({
            id: schema.grammarRun.id,
            mix: schema.grammarRun.mix,
            exerciseIds: schema.grammarRun.exerciseIds,
            shuffles: schema.grammarRun.shuffles,
            completedAt: schema.grammarRun.completedAt,
          })
          .from(schema.grammarRun)
          .where(and(eq(schema.grammarRun.id, runId), eq(schema.grammarRun.learnerId, learnerId)))
          .for("update");
        if (!run?.mix) throw new GrammarRunCancelledError();
        const now = clock.now();
        const { exercise, answered, score } = await answerInRun(tx, run, exerciseId, answer, now);
        if (!answered.right) await startReviewOver(tx, { id: learnerId, timezone }, exerciseId, now);
        const result = { ...answered, point: pointName(exercise) };
        if (!score) return { ...result, completed: null };
        await tx
          .update(schema.grammarRun)
          .set({ completedAt: now, rightCount: score.right, exerciseCount: score.total })
          .where(eq(schema.grammarRun.id, runId));
        const xp = grammarRunXp(score, true);
        await tx.insert(schema.xpEntry).values({ learnerId, amount: xp, kind: "grammar", earnedAt: now });
        const best = (await readBestScores(tx, learnerId)).get(run.mix) ?? score;
        return { ...result, completed: { ...score, best, xp } };
      });
    },
  };
}

/** The best score of the Learner's completed Mixed Grammar Runs of each group they have one of, by its code. */
async function readBestScores(db: Db, learnerId: string): Promise<Map<string, GrammarScore>> {
  const runs = await db
    .select({ mix: schema.grammarRun.mix, right: schema.grammarRun.rightCount, total: schema.grammarRun.exerciseCount })
    .from(schema.grammarRun)
    .where(
      and(
        eq(schema.grammarRun.learnerId, learnerId),
        isNotNull(schema.grammarRun.mix),
        isNotNull(schema.grammarRun.completedAt),
      ),
    );
  const bests = new Map<string, GrammarScore>();
  for (const { mix, right, total } of runs) {
    const score = { right: right ?? 0, total: total ?? 0 };
    const best = bests.get(mix!);
    if (!best || better(score, best)) bests.set(mix!, score);
  }
  return bests;
}

/** The codes of the groups the Learner has a Mixed Grammar Run of with an answer, not completed. */
async function readMixesUnderWay(db: Db, learnerId: string): Promise<Set<string | null>> {
  const runs = await db
    .selectDistinct({ mix: schema.grammarRun.mix })
    .from(schema.grammarRun)
    .innerJoin(schema.grammarAnswer, eq(schema.grammarAnswer.runId, schema.grammarRun.id))
    .where(and(eq(schema.grammarRun.learnerId, learnerId), isNull(schema.grammarRun.completedAt)));
  return new Set(runs.map(({ mix }) => mix));
}

/** The name of the Grammar Point `exercise` is about; null when it has none any more. */
function pointName({ point }: { point: string | null }): string | null {
  return point && grammarPointName(point);
}
