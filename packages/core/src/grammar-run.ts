import { randomInt } from "node:crypto";
import { and, asc, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { GrammarAnswerRow, GrammarExerciseDataRow } from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine } from "./content-text";
import { isPassingScore } from "./grammar-pass";
import { drawExercises, type GrammarRunHistory } from "./grammar-draw";
import { isTypedAnswerBlank, matchedAnswer, matchedGapAnswer, matchedOrder } from "./grammar-text";
import { grammarRunXp } from "./xp-rules";

/**
 * What a Learner answers to a Grammar Exercise: to a multiple choice one,
 * the option chosen, as shown to them, from 0; to a gap one, what they
 * typed in the gap; to an error correction or rewriting one, the whole
 * sentence they typed; to a word order one, every piece in the order they
 * put them, each as shown to them, from 0; to a cloze one, what they typed
 * in each gap of the text, in order; to a right-or-wrong one, whether they
 * judge its sentence correct, with the whole sentence corrected when not; to
 * a matching one, for each left half in order, the right half matched with
 * it, as shown to them, from 0.
 */
export type GrammarAnswer =
  | { kind: "choice"; option: number }
  | { kind: "gap" | "correction" | "rewrite"; text: string }
  | { kind: "order"; pieces: number[] }
  | { kind: "cloze"; texts: string[] }
  | GrammarJudgeAnswer
  | { kind: "matching"; matches: number[] };

/** What a Learner answers to a right-or-wrong Grammar Exercise. */
type GrammarJudgeAnswer = { kind: "judge"; judged: true } | { kind: "judge"; judged: false; text: string };

/** How an answered multiple choice Grammar Exercise went, its options numbered as shown to the Learner. */
export type GrammarChoiceAnswered = {
  chosen: number;
  right: boolean;
  /** The right option. */
  answer: number;
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** How a Grammar Exercise answered by typing went. */
export type GrammarTypedAnswered = {
  /** What the Learner typed, tidied. */
  given: string;
  right: boolean;
  /** Every answer accepted, the main one first. */
  answers: string[];
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** How an answered word order Grammar Exercise went. */
export type GrammarOrderAnswered = {
  /** The pieces in the order the Learner put them. */
  given: string[];
  right: boolean;
  /** Every right order of the pieces, the main one first. */
  orders: string[][];
  /** Why it is right, in Vietnamese. */
  explanation: string;
};

/** How an answered cloze Grammar Exercise went. */
export type GrammarClozeAnswered = {
  /** Whether every gap is right. */
  right: boolean;
  /** Each gap: what the Learner typed in it, tidied, whether that is right, and every answer accepted, the main one first. */
  gaps: { given: string; right: boolean; answers: string[] }[];
  /** Why the answers are right, in Vietnamese. */
  explanation: string;
};

/** How an answered right-or-wrong Grammar Exercise went. */
export type GrammarJudgeAnswered = {
  /** Whether the Learner judged the sentence correct. */
  judged: boolean;
  /** Their correction, tidied; null when they judged the sentence correct. */
  given: string | null;
  /** Whether they judged it as it is and, when it is wrong, corrected it right. */
  right: boolean;
  /** Whether the sentence is correct. */
  correct: boolean;
  /** Every correction accepted, the main one first; none when the sentence is correct. */
  corrections: string[];
  /** Why, in Vietnamese. */
  explanation: string;
};

/** How an answered matching Grammar Exercise went. */
export type GrammarMatchingAnswered = {
  /** Whether every pair is right. */
  right: boolean;
  /** Each left half in order: the right half the Learner matched it with, whether that is right, and the one that goes with it. */
  pairs: { left: string; given: string; right: boolean; answer: string }[];
  /** Why the pairs are right, in Vietnamese. */
  explanation: string;
};

/** How an answered Grammar Exercise went. */
export type GrammarAnswered =
  | GrammarChoiceAnswered
  | GrammarTypedAnswered
  | GrammarOrderAnswered
  | GrammarClozeAnswered
  | GrammarJudgeAnswered
  | GrammarMatchingAnswered;

/**
 * A Grammar Exercise in a Learner's Grammar Run: a multiple choice one with
 * its options in the order the run shows them; a gap, cloze or
 * right-or-wrong one, its prompt alone;
 * an error correction one, its wrong sentence as the prompt; a rewriting
 * one, its sentence as the prompt and what to do with it; a word order
 * one with its pieces in the order the run shows them and the punctuation
 * that ends the sentence; or a matching one with its left halves, and its
 * right ones in the order the run shows them.
 */
export type GrammarExerciseToDo = { id: string; prompt: string } & (
  | { kind: "choice"; options: string[]; /** How it went; null until answered. */ answered: GrammarChoiceAnswered | null }
  | { kind: "gap"; /** How it went; null until answered. */ answered: GrammarTypedAnswered | null }
  | { kind: "correction"; /** How it went; null until answered. */ answered: GrammarTypedAnswered | null }
  | { kind: "rewrite"; instruction: string; /** How it went; null until answered. */ answered: GrammarTypedAnswered | null }
  | { kind: "cloze"; /** How it went; null until answered. */ answered: GrammarClozeAnswered | null }
  | { kind: "judge"; /** How it went; null until answered. */ answered: GrammarJudgeAnswered | null }
  | {
      kind: "matching";
      lefts: string[];
      rights: string[];
      /** How it went; null until answered. */
      answered: GrammarMatchingAnswered | null;
    }
  | {
      kind: "order";
      pieces: string[];
      end: string;
      /** How it went; null until answered. */
      answered: GrammarOrderAnswered | null;
    }
);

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

/** Thrown when an exercise already answered in a Grammar Run is answered again. */
export class GrammarExerciseAnsweredError extends Error {
  constructor() {
    super("This Grammar Exercise is already answered in this Grammar Run");
    this.name = "GrammarExerciseAnsweredError";
  }
}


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
        const underWay = await readUnfinishedRun(tx, learnerId, lesson.id);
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
        const exercises = drawExercises(bank, await readHistory(tx, learnerId, lesson.id), random);
        if (exercises.length === 0) return null;
        // Does nothing when another tab has begun one meanwhile, which is then the run.
        await tx
          .insert(schema.grammarRun)
          .values({
            learnerId,
            lessonId: lesson.id,
            exerciseIds: exercises.map(({ id }) => id),
            shuffles: Object.fromEntries(
              exercises.flatMap(({ id, data }) => {
                if (data.kind === "choice") return [[id, shuffled(data.options.length)]];
                if (data.kind === "order") return [[id, unsolvedShuffle(data)]];
                if (data.kind === "matching") return [[id, unmatchedShuffle(data.pairs.length)]];
                return [];
              }),
            ),
            startedAt: clock.now(),
          })
          .onConflictDoNothing();
        return readUnfinishedRun(tx, learnerId, lesson.id);
      });
      if (!run) return null;
      const answers = new Map(
        (await db.select().from(schema.grammarAnswer).where(eq(schema.grammarAnswer.runId, run.id))).map((answer) => [
          answer.exerciseId,
          answer,
        ]),
      );

      return {
        runId: run.id,
        exercises: run.exercises.map((exercise): GrammarExerciseToDo => {
          const { id, prompt, data, explanation } = exercise;
          const answer = answers.get(id);
          if (data.kind === "gap" || data.kind === "correction" || data.kind === "rewrite") {
            const given = answer?.answer.kind === data.kind ? answer.answer.text : null;
            const answered = given === null ? null : { given, right: answer!.right, answers: data.answers, explanation };
            if (data.kind === "rewrite") return { id, kind: data.kind, prompt, instruction: data.instruction, answered };
            return { id, kind: data.kind, prompt, answered };
          }
          if (data.kind === "order") {
            const order = orderOf(run.shuffles, id, data.pieces.length);
            const put = answer?.answer.kind === "order" ? answer.answer.pieces : null;
            return {
              id,
              kind: "order",
              prompt,
              pieces: order.map((i) => data.pieces[i]),
              end: data.end,
              answered: put === null ? null : orderAnswered(data, put, explanation, answer!.right),
            };
          }
          if (data.kind === "cloze") {
            const kept = answer?.answer.kind === "cloze" ? answer.answer : null;
            return {
              id,
              kind: "cloze",
              prompt,
              answered: kept && clozeAnswered(data.gaps, kept.texts, kept.rights, explanation),
            };
          }
          if (data.kind === "judge") {
            const kept = answer?.answer.kind === "judge" ? answer.answer : null;
            return { id, kind: "judge", prompt, answered: kept && judgeAnswered(data, kept, explanation, answer!.right) };
          }
          if (data.kind === "matching") {
            const order = orderOf(run.shuffles, id, data.pairs.length);
            const matches = answer?.answer.kind === "matching" ? answer.answer.matches : null;
            return {
              id,
              kind: "matching",
              prompt,
              lefts: data.pairs.map(({ left }) => left),
              rights: order.map((i) => data.pairs[i].right),
              answered: matches && matchingAnswered(data.pairs, matches, explanation),
            };
          }
          const order = orderOf(run.shuffles, id, data.options.length);
          const option = answer?.answer.kind === "choice" ? answer.answer.option : null;
          return {
            id,
            kind: "choice",
            prompt,
            options: order.map((i) => data.options[i]),
            answered: option === null ? null : choiceAnswered(order, data.answer, explanation, option, answer!.right),
          };
        }),
      };
    },

    /**
     * Answers the exercise `exerciseId` in the Learner's Grammar Run
     * `runId`, and tells how it went. Answering the last exercise left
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
        await tx
          .select({ id: schema.learner.id })
          .from(schema.learner)
          .where(eq(schema.learner.id, learnerId))
          .for("update");
        // Locked so answers given at once, from two devices too, complete it once.
        const [run] = await tx
          .select({
            lessonId: schema.grammarRun.lessonId,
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
        if (run.completedAt) throw new GrammarExerciseAnsweredError();
        const exercises = await readRunExercises(tx, run.exerciseIds);
        const exercise = exercises.find(({ id }) => id === exerciseId);
        if (!exercise) throw new Error(`No Grammar Exercise "${exerciseId}" in this Grammar Run`);
        const { prompt, data, explanation } = exercise;
        let saving: { answer: GrammarAnswerRow; right: boolean };
        let result: GrammarAnswered;
        if (data.kind === "gap" || data.kind === "correction" || data.kind === "rewrite") {
          if (answer.kind !== data.kind) throw new GrammarAnswerKindError(answer.kind, data.kind);
          const given = tidyLine(answer.text);
          if (isTypedAnswerBlank(given)) throw new Error("A Grammar Exercise answered by typing cannot be answered blank");
          const matched =
            data.kind === "gap" ? matchedGapAnswer(given, { prompt, answers: data.answers }) : matchedAnswer(given, data.answers);
          const right = matched !== null;
          saving = { answer: { kind: data.kind, text: given }, right };
          result = { given, right, answers: data.answers, explanation };
        } else if (data.kind === "order") {
          if (answer.kind !== "order") throw new GrammarAnswerKindError(answer.kind, data.kind);
          const order = orderOf(run.shuffles, exerciseId, data.pieces.length);
          const shown = answer.pieces;
          if (!hasEachOnce(shown, order.length)) {
            throw new Error("A word order Grammar Exercise is answered with every piece, once each");
          }
          const pieces = shown.map((i) => order[i]);
          const given = pieces.map((i) => data.pieces[i]);
          const right = isRightOrder(data, given);
          saving = { answer: { kind: "order", pieces }, right };
          result = orderAnswered(data, pieces, explanation, right);
        } else if (data.kind === "cloze") {
          if (answer.kind !== "cloze") throw new GrammarAnswerKindError(answer.kind, data.kind);
          const texts = answer.texts.map(tidyLine);
          if (texts.length !== data.gaps.length) {
            throw new Error("A cloze Grammar Exercise is answered with a text for every gap");
          }
          if (texts.some(isTypedAnswerBlank)) throw new Error("A cloze Grammar Exercise cannot have a gap left blank");
          const rights = data.gaps.map((answers, i) => matchedAnswer(texts[i], answers) !== null);
          const answered = clozeAnswered(data.gaps, texts, rights, explanation);
          saving = { answer: { kind: "cloze", texts, rights }, right: answered.right };
          result = answered;
        } else if (data.kind === "judge") {
          if (answer.kind !== "judge") throw new GrammarAnswerKindError(answer.kind, data.kind);
          const given: GrammarJudgeAnswer = answer.judged
            ? { kind: "judge", judged: true }
            : { kind: "judge", judged: false, text: tidyLine(answer.text) };
          if (!given.judged && isTypedAnswerBlank(given.text)) {
            throw new Error("A sentence judged wrong cannot have its correction left blank");
          }
          const right = given.judged ? data.correct : matchedAnswer(given.text, data.corrections) !== null;
          saving = { answer: given, right };
          result = judgeAnswered(data, given, explanation, right);
        } else if (data.kind === "matching") {
          if (answer.kind !== "matching") throw new GrammarAnswerKindError(answer.kind, data.kind);
          const order = orderOf(run.shuffles, exerciseId, data.pairs.length);
          if (!hasEachOnce(answer.matches, order.length)) {
            throw new Error("A matching Grammar Exercise is answered with a right half for every left one, once each");
          }
          const matches = answer.matches.map((i) => order[i]);
          const answered = matchingAnswered(data.pairs, matches, explanation);
          saving = { answer: { kind: "matching", matches }, right: answered.right };
          result = answered;
        } else {
          if (answer.kind !== "choice") throw new GrammarAnswerKindError(answer.kind, data.kind);
          const shown = answer.option;
          const order = orderOf(run.shuffles, exerciseId, data.options.length);
          if (!Number.isInteger(shown) || shown < 0 || shown >= order.length) {
            throw new Error(`No option ${shown} in this Grammar Exercise`);
          }
          const option = order[shown];
          const right = option === data.answer;
          saving = { answer: { kind: "choice", option }, right };
          result = choiceAnswered(order, data.answer, explanation, option, right);
        }

        const now = clock.now();
        const saved = await tx
          .insert(schema.grammarAnswer)
          .values({ runId, exerciseId, ...saving, answeredAt: now })
          .onConflictDoNothing()
          .returning({ runId: schema.grammarAnswer.runId });
        if (saved.length === 0) throw new GrammarExerciseAnsweredError();

        const [{ done, rights }] = await tx
          .select({
            done: count(),
            rights: sql<number>`count(*) filter (where ${schema.grammarAnswer.right})`.mapWith(Number),
          })
          .from(schema.grammarAnswer)
          .where(eq(schema.grammarAnswer.runId, runId));
        if (done < exercises.length) return { ...result, completed: null };
        const score = { right: rights, total: exercises.length };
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
          .set({ completedAt: now, rightCount: rights, exerciseCount: exercises.length, passed })
          .where(eq(schema.grammarRun.id, runId));
        await tx.insert(schema.xpEntry).values({ learnerId, amount: xp, kind: "grammar", earnedAt: now });
        return { ...result, completed: { ...score, xp, passed, lessonCompleted } };
      });
    },
  };
}

/** The Grammar Exercises `ids`, in that order. */
async function readRunExercises(db: Db, ids: string[]) {
  const rows = await db
    .select({
      id: schema.grammarExercise.id,
      prompt: schema.grammarExercise.prompt,
      data: schema.grammarExercise.data,
      explanation: schema.grammarExercise.explanation,
    })
    .from(schema.grammarExercise)
    .where(inArray(schema.grammarExercise.id, ids));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** The Learner's run of the lesson `lessonId` not completed, with its exercises in order; null when they have none. */
async function readUnfinishedRun(db: Db, learnerId: string, lessonId: string) {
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
        eq(schema.grammarRun.lessonId, lessonId),
        isNull(schema.grammarRun.completedAt),
      ),
    );
  return run ? { ...run, exercises: await readRunExercises(db, run.exerciseIds) } : null;
}

/** What the Learner's completed runs of the lesson `lessonId` tell of the exercises they have met. */
async function readHistory(db: Db, learnerId: string, lessonId: string): Promise<GrammarRunHistory> {
  const runs = await db
    .select({ exerciseIds: schema.grammarRun.exerciseIds, completedAt: schema.grammarRun.completedAt })
    .from(schema.grammarRun)
    .where(
      and(
        eq(schema.grammarRun.learnerId, learnerId),
        eq(schema.grammarRun.lessonId, lessonId),
        isNotNull(schema.grammarRun.completedAt),
      ),
    )
    .orderBy(asc(schema.grammarRun.completedAt));
  return {
    first: runs.length === 0,
    // Oldest first, so the last time an exercise was met is the one kept.
    metAt: new Map(runs.flatMap(({ exerciseIds, completedAt }) => exerciseIds.map((id) => [id, completedAt!]))),
    previous: new Set(runs.at(-1)?.exerciseIds),
  };
}

/** A random number from 0 up to 1. */
function random(): number {
  return randomInt(2 ** 32) / 2 ** 32;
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

/** How many shuffles a run tries before it gives up looking for one not already a right order. */
const SHUFFLE_TRIES = 20;

/**
 * The pieces of a word order exercise in a random order that is not a
 * right one already, so there is something to do. Pieces that can only be
 * put right, as "the / the", are shown in any order.
 */
function unsolvedShuffle(data: OrderData): number[] {
  let order = shuffled(data.pieces.length);
  for (let i = 1; i < SHUFFLE_TRIES && isRightOrder(data, order.map((j) => data.pieces[j])); i++) {
    order = shuffled(data.pieces.length);
  }
  return order;
}

/**
 * The numbers 0 to `n` - 1 in a random order other than their own, in
 * which the right halves of a matching exercise would face their left ones.
 */
function unmatchedShuffle(n: number): number[] {
  const order = shuffled(n);
  return order.every((i, at) => i === at) ? [...order.slice(1), order[0]] : order;
}

/** Whether `numbers` are 0 to `n` - 1, each once, in any order. */
function hasEachOnce(numbers: number[], n: number): boolean {
  return (
    numbers.length === n && new Set(numbers).size === n && numbers.every((i) => Number.isInteger(i) && i >= 0 && i < n)
  );
}

/** Whether `pieces`, as texts, read as one of the right orders of a word order exercise. */
function isRightOrder(data: OrderData, pieces: string[]): boolean {
  return matchedOrder(pieces, data.orders) !== null;
}

type OrderData = Extract<GrammarExerciseDataRow, { kind: "order" }>;

/** Thrown when an answer is not of the kind its Grammar Exercise is. */
class GrammarAnswerKindError extends Error {
  constructor(answer: string, exercise: string) {
    super(`A ${answer} answer is not of the kind of this ${exercise} Grammar Exercise`);
  }
}

/**
 * The order a run shows the `n` options, pieces or right halves of the exercise
 * `exerciseId` in, as indexes into them. One the run kept no order for,
 * or one that no longer fits it, shows them as written.
 */
function orderOf(shuffles: Record<string, number[]>, exerciseId: string, n: number): number[] {
  const kept = shuffles[exerciseId];
  if (kept && hasEachOnce(kept, n)) return kept;
  return Array.from({ length: n }, (_, i) => i);
}

/**
 * How a multiple choice exercise, its right option `answer`, went with
 * `option` chosen, both as written; numbered as `order` shows them.
 */
function choiceAnswered(
  order: number[],
  answer: number,
  explanation: string,
  option: number,
  right: boolean,
): GrammarChoiceAnswered {
  return { chosen: order.indexOf(option), right, answer: order.indexOf(answer), explanation };
}

/** How a word order exercise went with its pieces put at `pieces`, as written. */
function orderAnswered(
  data: OrderData,
  pieces: number[],
  explanation: string,
  right: boolean,
): GrammarOrderAnswered {
  return { given: pieces.map((i) => data.pieces[i]), right, orders: data.orders, explanation };
}

/**
 * How a cloze exercise went with `texts` typed in its `gaps`, `rights`
 * telling which were right when it was answered: an answer accepted since
 * makes none of them right.
 */
function clozeAnswered(
  gaps: string[][],
  texts: string[],
  rights: boolean[],
  explanation: string,
): GrammarClozeAnswered {
  return {
    right: rights.every(Boolean),
    gaps: gaps.map((answers, i) => ({ given: texts[i], right: rights[i], answers })),
    explanation,
  };
}

/** How a right-or-wrong exercise went with the answer `given`. */
function judgeAnswered(
  { correct, corrections }: Extract<GrammarExerciseDataRow, { kind: "judge" }>,
  given: GrammarJudgeAnswer,
  explanation: string,
  right: boolean,
): GrammarJudgeAnswered {
  return { judged: given.judged, given: given.judged ? null : given.text, right, correct, corrections, explanation };
}

/** How a matching exercise went with the left half of each of its `pairs` matched with the right half of the pair `matches` tells. */
function matchingAnswered(
  pairs: { left: string; right: string }[],
  matches: number[],
  explanation: string,
): GrammarMatchingAnswered {
  return {
    right: matches.every((match, i) => match === i),
    pairs: pairs.map(({ left, right }, i) => ({ left, given: pairs[matches[i]].right, right: matches[i] === i, answer: right })),
    explanation,
  };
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
  /** The best score of their completed runs; null when none is. */
  best: GrammarScore | null;
};

/** How a Learner stands with a Grammar Lesson they have no Grammar Run of. */
export const NOT_STARTED: GrammarStanding = { status: "not-started", completed: false, best: null };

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
      passed: schema.grammarRun.passed,
      answers: count(schema.grammarAnswer.exerciseId),
    })
    .from(schema.grammarRun)
    .leftJoin(schema.grammarAnswer, eq(schema.grammarAnswer.runId, schema.grammarRun.id))
    .where(eq(schema.grammarRun.learnerId, learnerId))
    .groupBy(schema.grammarRun.id);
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
  return standings;
}

/** Whether a completed run completes its lesson; `passed` is null when the app of the release before the pass mark saved it. */
function completesLesson({ passed }: { passed: boolean | null }): boolean {
  return passed ?? true;
}

/** Whether `a` is a better score than `b`: more right of all, then more right. */
function better(a: GrammarScore, b: GrammarScore): boolean {
  const difference = a.right * b.total - b.right * a.total;
  return difference > 0 || (difference === 0 && a.right > b.right);
}
