import { createHash } from "node:crypto";
import { and, arrayOverlaps, asc, count, eq, inArray, isNull, max, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { Accent, CoreDeps, Db, WordAudio } from ".";
import { freeSlug, tidyLine, tidyTitle } from "./content-text";
import { TtsNotConfiguredError } from "./dictation-line-audio";
import { fitsFirstRun, RUN_EXERCISES } from "./grammar-draw";
import {
  exampleParts,
  exercisesCancellingRuns,
  typedAnswerKey,
  gapCount,
  hasWords,
  isTypedAnswerBlank,
  matchedAnswer,
  orderKey,
  spokenExample,
  tidyExplanation,
  usesEveryPiece,
} from "./grammar-text";
import { grammarPointName } from "./grammar-point";
import { ACCENTS } from "./word-audio";

/** The CEFR levels a Grammar Lesson may be at, easiest first. */
export const GRAMMAR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type GrammarLevel = (typeof GRAMMAR_LEVELS)[number];

export type GrammarLessonState = "draft" | "published" | "hidden";

/** What an Operator names a Grammar Lesson by. */
export type GrammarLessonDetails = { title: string; level: GrammarLevel };

/** An example sentence of a Grammar Lesson as an Operator writes it. */
export type GrammarExampleInput = {
  /** The English, with the words the lesson is about between `**`. */
  english: string;
  vietnamese: string;
};

/** How many options a multiple choice Grammar Exercise has. */
export const CHOICE_OPTIONS = 4;

/** How hard a Grammar Exercise may be, easiest first. */
export const EXERCISE_DIFFICULTIES = [1, 2, 3] as const;
export type GrammarExerciseDifficulty = (typeof EXERCISE_DIFFICULTIES)[number];

type ExerciseBase = {
  /** The exercise of the lesson this is, however changed or moved; a new one when left out. */
  id?: string;
  prompt: string;
  /** Why the answer is right, in Vietnamese, shown once answered. */
  explanation: string;
  /** How hard it is; easy when left out. */
  difficulty?: GrammarExerciseDifficulty;
  /** The code of the Grammar Point it is about, one the lesson teaches; the first of them when left out. */
  point?: string | null;
};

/** A multiple choice Grammar Exercise as an Operator writes it: its options, `answer` the index of the right one. */
export type GrammarChoiceInput = ExerciseBase & { kind: "choice"; options: readonly string[]; answer: number };

/**
 * A gap Grammar Exercise as an Operator writes it: a prompt with exactly
 * one gap, written as `___`, and every answer accepted in it, as "if" and
 * "whether". A contraction and its full form are one answer, so either
 * will do. The first is the one shown as the answer.
 */
export type GrammarGapInput = ExerciseBase & { kind: "gap"; answers: readonly string[] };

/**
 * An error correction Grammar Exercise as an Operator writes it: its prompt
 * a wrong sentence, and every right sentence accepted in its place. The
 * first is the one shown as the answer.
 */
export type GrammarCorrectionInput = ExerciseBase & { kind: "correction"; answers: readonly string[] };

/**
 * A rewriting Grammar Exercise as an Operator writes it: its prompt a
 * sentence, what a Learner is to do with it, in Vietnamese, as "Bắt đầu
 * bằng If", and every new sentence accepted. The first is the one shown
 * as the answer.
 */
export type GrammarRewriteInput = ExerciseBase & { kind: "rewrite"; instruction: string; answers: readonly string[] };

/**
 * A word order Grammar Exercise as an Operator writes it: the pieces a
 * Learner puts in order, the punctuation that ends the sentence, shown in
 * place, and every right order of the pieces, each as their texts, as
 * "Yesterday / I / went / to school" and "I / went / to school / yesterday".
 * The first right order is the one shown as the answer.
 */
export type GrammarOrderInput = ExerciseBase & {
  kind: "order";
  pieces: readonly string[];
  end: string;
  orders: readonly (readonly string[])[];
};

/** How few pieces a word order Grammar Exercise may have: one would have nothing to put in order. */
export const ORDER_PIECES_MIN = 2;

/**
 * A cloze Grammar Exercise as an Operator writes it: a short text, its
 * prompt, with several gaps, each written as `___`, and for each gap, in
 * order, every answer accepted in it, as those of a gap exercise.
 */
export type GrammarClozeInput = ExerciseBase & { kind: "cloze"; gaps: readonly (readonly string[])[] };

/** How few gaps the text of a cloze Grammar Exercise may have: with one it would be a gap exercise. */
export const CLOZE_GAPS_MIN = 2;

/**
 * A right-or-wrong Grammar Exercise as an Operator writes it: its prompt a
 * sentence, whether that is correct, and, when it is not, every right
 * sentence accepted in its place. The first is the one shown as the
 * answer. A correct sentence keeps no corrections.
 */
export type GrammarJudgeInput = ExerciseBase & { kind: "judge"; correct: boolean; corrections: readonly string[] };

/** Two halves of a sentence that go together, as "If it rains," and "we will stay home." */
export type GrammarPair = { left: string; right: string };

/**
 * A matching Grammar Exercise as an Operator writes it: its prompt, what
 * to do, and the pairs a Learner puts back together. No two left halves
 * are alike and no two right ones, so each half goes with one other. A
 * Learner sees the right halves shuffled.
 */
export type GrammarMatchingInput = ExerciseBase & { kind: "matching"; pairs: readonly GrammarPair[] };

/** How few pairs a matching Grammar Exercise may have: with two, one pair gives the other away. */
export const MATCHING_PAIRS_MIN = 3;

/** A Grammar Exercise as an Operator writes it: multiple choice, gap, word order, error correction, rewriting, cloze, right-or-wrong or matching. */
export type GrammarExerciseInput =
  | GrammarChoiceInput
  | GrammarGapInput
  | GrammarOrderInput
  | GrammarCorrectionInput
  | GrammarRewriteInput
  | GrammarClozeInput
  | GrammarJudgeInput
  | GrammarMatchingInput;

/** A Grammar Exercise as an Operator reads it. */
export type GrammarExercise = {
  id: string;
  position: number;
  difficulty: GrammarExerciseDifficulty;
  /** The code of the Grammar Point it is about, one of those its lesson teaches; null while the lesson teaches none. */
  point: string | null;
} & (
  | (GrammarChoiceInput & { options: string[] })
  | (GrammarGapInput & { answers: string[] })
  | (GrammarOrderInput & { pieces: string[]; orders: string[][] })
  | (GrammarCorrectionInput & { answers: string[] })
  | (GrammarRewriteInput & { answers: string[] })
  | (GrammarClozeInput & { gaps: string[][] })
  | (GrammarJudgeInput & { corrections: string[] })
  | (GrammarMatchingInput & { pairs: GrammarPair[] })
);

/** Everything an Operator writes for a Grammar Lesson, saved in one go. */
export type GrammarLessonInput = GrammarLessonDetails & {
  explanation: string;
  /** The codes of the Grammar Points it teaches; none when left out. */
  points?: readonly string[];
  examples: readonly GrammarExampleInput[];
  /** Its Grammar Exercises in order; none when left out. */
  exercises?: readonly GrammarExerciseInput[];
};

/** An example sentence as an Operator reads it, with its audio URLs, null until made. */
export type GrammarExample = GrammarExampleInput & {
  position: number;
  audioUk: string | null;
  audioUs: string | null;
};

export type GrammarLessonSummary = {
  id: string;
  slug: string;
  title: string;
  level: GrammarLevel;
  state: GrammarLessonState;
  exampleCount: number;
};

export type GrammarLesson = {
  id: string;
  slug: string;
  title: string;
  level: GrammarLevel;
  state: GrammarLessonState;
  explanation: string;
  /** The codes of the Grammar Points it teaches. */
  points: string[];
  examples: GrammarExample[];
  exercises: GrammarExercise[];
};

const EXAMPLE_PARTS = ["english", "vietnamese", "audioUk", "audioUs"] as const;
/** A part of an example sentence a published Grammar Lesson needs. */
export type GrammarExamplePart = (typeof EXAMPLE_PARTS)[number];

/** Why a Grammar Lesson cannot be published yet. */
export type GrammarPublishBlocker =
  | { kind: "no-explanation" }
  | { kind: "no-examples" }
  | { kind: "incomplete-example"; position: number; missing: GrammarExamplePart[] }
  | { kind: "incomplete-exercise"; position: number; missing: GrammarExerciseText[] }
  /** Only `fit` exercises can be in a Learner's first Grammar Run, fewer than it draws. */
  | { kind: "few-exercises"; fit: number };

/** A text of a Grammar Exercise a published Grammar Lesson needs: "options" when any option is blank. */
export type GrammarExerciseText = "prompt" | "instruction" | "options" | "explanation";

export type GrammarPublishResult =
  | { published: true }
  | { published: false; reasons: GrammarPublishBlocker[] };

/** An example sentence's audio in one accent that could not be made. */
export type GrammarAudioFailure = { position: number; accent: Accent };

/** How a run of generateGrammarAudio went. */
export type GrammarAudioRun = { made: number; failed: GrammarAudioFailure[] };

/** Thrown when example sentences, at `positions`, have `**` marks that are not paired. */
export class GrammarExampleError extends Error {
  constructor(public readonly positions: number[]) {
    super(`The bold marks of example sentences ${positions.join(", ")} are not paired`);
    this.name = "GrammarExampleError";
  }
}

/**
 * What is wrong with how a Grammar Exercise is made: a multiple choice one
 * without four options, with an answer that is not one of them, or with
 * two options alike, so that more than one would be right; a gap one
 * whose prompt, once written, has no gap or more than one, or with no
 * answer accepted; a word order one with fewer than two pieces, an end
 * that is not punctuation, no right order, or a right order that does not
 * use every piece exactly once; an error correction or rewriting one with
 * no right sentence accepted, or whose prompt would itself be graded
 * right; a cloze one whose text, once written, has fewer than two gaps or
 * not as many as there are lists of answers, or with a gap no answer is
 * accepted in; a right-or-wrong one whose sentence is wrong with no
 * correction accepted, or would itself be graded a right correction; a
 * matching one with fewer than three pairs, a pair with one half blank, or
 * two left or two right halves that would be graded the same; any with a
 * difficulty other than 1, 2 or 3.
 */
export type GrammarExerciseProblem =
  | "option-count"
  | "answer"
  | "same-options"
  | "gap-count"
  | "no-answers"
  | "prompt-accepted"
  | "piece-count"
  | "end"
  | "no-orders"
  | "order-pieces"
  | "few-gaps"
  | "gap-answers"
  | "no-corrections"
  | "few-pairs"
  | "half-pair"
  | "same-lefts"
  | "same-rights"
  | "difficulty";

/** Thrown when Grammar Exercises are not made as their kind needs. */
export class GrammarExerciseError extends Error {
  constructor(public readonly problems: { position: number; problem: GrammarExerciseProblem }[]) {
    super(`Grammar Exercises ${problems.map((p) => `${p.position} (${p.problem})`).join(", ")} are not made right`);
    this.name = "GrammarExerciseError";
  }
}

/** Thrown when Grammar Exercises, at `positions`, are about Grammar Points their lesson does not teach. */
export class GrammarExercisePointError extends Error {
  constructor(public readonly untaught: { point: string; positions: number[] }[]) {
    super(
      `Grammar Exercises are about points the lesson does not teach: ${untaught.map((u) => `${u.point} (${u.positions.join(", ")})`).join(", ")}`,
    );
    this.name = "GrammarExercisePointError";
  }
}

/** Thrown when a save would leave a published or hidden Grammar Lesson unfit to publish, with every reason. */
export class GrammarLessonIncompleteError extends Error {
  constructor(public readonly reasons: GrammarPublishBlocker[]) {
    super(`A published Grammar Lesson cannot be saved like this: ${reasons.map((r) => r.kind).join(", ")}`);
    this.name = "GrammarLessonIncompleteError";
  }
}

/** Thrown when the audio of a published or hidden Grammar Lesson's new example sentences cannot be made. */
export class GrammarExampleAudioError extends Error {
  constructor(public readonly failed: GrammarAudioFailure[]) {
    super(`No audio for example sentences ${failed.map((f) => `${f.position} (${f.accent})`).join(", ")}`);
    this.name = "GrammarExampleAudioError";
  }
}

/** Thrown when a change only a draft allows is asked of a published or hidden Grammar Lesson. */
export class GrammarLessonNotDraftError extends Error {
  constructor() {
    super("Only a draft Grammar Lesson can be changed this way");
    this.name = "GrammarLessonNotDraftError";
  }
}

/** Grammar Lesson actions only an Operator may take. Reached through asOperator. */
export function grammarLessonEditing({ db, clock, wordAudio }: CoreDeps) {
  /**
   * The audio of `examples` the published or hidden lesson `id` has none
   * for yet, by what they say, made now in both accents. None for a
   * draft, whose audio is made when the Operator asks. Throws
   * GrammarExampleAudioError, listing each that failed, when any does.
   */
  async function speakNewExamples(id: string, examples: GrammarExampleInput[]) {
    const made = new Map<string, Record<(typeof AUDIO_COLUMN)[Accent], string>>();
    const [lesson] = await db
      .select({ state: schema.grammarLesson.state })
      .from(schema.grammarLesson)
      .where(eq(schema.grammarLesson.id, id));
    if (!lesson || lesson.state === "draft") return made;
    const heard = new Set((await readExamples(db, id)).map((e) => spokenExample(e.english)));
    const jobs = examples.flatMap(({ english }, position) =>
      english && !heard.has(spokenExample(english))
        ? ACCENTS.map((accent) => ({ spoken: spokenExample(english), position, accent }))
        : [],
    );
    if (jobs.length === 0) return made;
    if (!wordAudio) throw new TtsNotConfiguredError();
    const urls = await Promise.all(jobs.map(({ spoken, accent }) => speakExample(wordAudio, spoken, accent)));
    const failed = jobs.filter((_, i) => urls[i] === null).map(({ position, accent }) => ({ position, accent }));
    if (failed.length > 0) throw new GrammarExampleAudioError(failed);
    jobs.forEach(({ spoken, accent }, i) => {
      made.set(spoken, { ...made.get(spoken)!, [AUDIO_COLUMN[accent]]: urls[i]! });
    });
    return made;
  }

  return {
    /** Creates an empty draft Grammar Lesson at the end of its level. Returns its id and slug. */
    async createGrammarLesson(input: GrammarLessonDetails): Promise<{ id: string; slug: string }> {
      const details = checkDetails(input);
      return db.transaction(async (tx) => {
        const [created] = await tx
          .insert(schema.grammarLesson)
          .values({
            ...details,
            slug: await lessonSlug(tx, details),
            position: await endOfLevel(tx, details.level),
            state: "draft",
            source: "operator",
            explanation: "",
            createdAt: clock.now(),
          })
          .returning({ id: schema.grammarLesson.id, slug: schema.grammarLesson.slug });
        return created;
      });
    },

    /**
     * Saves everything of the Grammar Lesson `id` at once. In a draft,
     * blank text is kept: it only stops the draft being published. An
     * example keeps its audio while it says the same words, wherever it
     * moves; one that says other words has none. A new level puts the
     * lesson at its end. A new title or level gives a draft a new slug; a
     * published or hidden lesson keeps its slug, so its page stays where
     * Learners found it. Throws GrammarExampleError when an example's `**`
     * marks are not paired, GrammarExerciseError when an exercise is
     * not made as its kind needs, and GrammarExercisePointError when one is
     * about a Grammar Point the lesson does not teach, as when that point
     * is taken away.
     *
     * A published or hidden lesson stays fit to publish: an example with
     * new words gets its audio in both accents first, saved with them, or
     * GrammarExampleAudioError when it cannot be made; anything else that
     * would stop publishing throws GrammarLessonIncompleteError. Either
     * way nothing is saved.
     *
     * An exercise given with its id stays the same one, however changed or
     * moved, with the Learners' answers to it; one without an id, or with
     * one the lesson does not have, is new. The Grammar Runs under way that
     * have an exercise exercisesCancellingRuns lists are cancelled; other
     * runs go on, and completed ones keep their score.
     */
    async saveGrammarLesson(id: string, input: GrammarLessonInput): Promise<void> {
      const details = checkDetails(input);
      const points = checkPoints(input.points ?? []);
      const examples = checkExamples(input.examples);
      const exercises = placeInPoints(checkExercises(input.exercises ?? []), points);
      // Made before the transaction: TTS is too slow to hold the lesson locked.
      const made = await speakNewExamples(id, examples);
      await db.transaction(async (tx) => {
        const old = await lockLesson(tx, id);
        const draft = old.state === "draft";
        const moved = old.level !== details.level;
        let slug = old.slug;
        if (draft && (moved || old.title !== details.title)) {
          // Its own slug must not count as taken.
          await tx.update(schema.grammarLesson).set({ slug: id }).where(eq(schema.grammarLesson.id, id));
          slug = await lessonSlug(tx, details);
        }
        await tx
          .update(schema.grammarLesson)
          .set({
            ...details,
            slug,
            explanation: tidyExplanation(input.explanation),
            points,
            ...(moved && { position: await endOfLevel(tx, details.level) }),
          })
          .where(eq(schema.grammarLesson.id, id));

        const heard = new Map(
          (await readExamples(tx, id)).map((e) => [
            spokenExample(e.english),
            { audioUk: e.audioUk, audioUs: e.audioUs },
          ]),
        );
        await tx.delete(schema.grammarExample).where(eq(schema.grammarExample.lessonId, id));
        if (examples.length > 0) {
          await tx.insert(schema.grammarExample).values(
            examples.map((example, position) => ({
              ...example,
              ...(heard.get(spokenExample(example.english)) ?? made.get(spokenExample(example.english))),
              lessonId: id,
              position,
            })),
          );
        }

        await writeExercises(tx, id, exercises);
        if (draft) return;
        const reasons = publishBlockers(
          tidyExplanation(input.explanation),
          await readExamples(tx, id),
          await readExercises(tx, id),
        );
        // Thrown, it undoes the whole save.
        if (reasons.length > 0) throw new GrammarLessonIncompleteError(reasons);
      });
    },

    /**
     * Speaks and stores, in both accents, the audio the examples of the
     * draft `id` are missing, and counts the files it saved. An example
     * with no English yet is left for later. One that fails is logged,
     * listed and left without audio, so the next run tries it again.
     * Throws TtsNotConfiguredError when no TTS is set up.
     */
    async generateGrammarAudio(id: string): Promise<GrammarAudioRun> {
      if (!wordAudio) throw new TtsNotConfiguredError();
      const [lesson] = await db
        .select({ state: schema.grammarLesson.state })
        .from(schema.grammarLesson)
        .where(eq(schema.grammarLesson.id, id));
      if (!lesson) throw new Error(`No Grammar Lesson "${id}"`);
      if (lesson.state !== "draft") throw new GrammarLessonNotDraftError();

      const rows = await db
        .select()
        .from(schema.grammarExample)
        .where(eq(schema.grammarExample.lessonId, id))
        .orderBy(asc(schema.grammarExample.position));
      const jobs = rows.flatMap((example) =>
        example.english
          ? ACCENTS.filter((accent) => example[AUDIO_COLUMN[accent]] === null).map((accent) => ({ example, accent }))
          : [],
      );
      // A lesson has a few dozen files at most, so they are made all at once.
      const outcomes = await Promise.all(
        jobs.map(async ({ example, accent }): Promise<"made" | "skipped" | GrammarAudioFailure> => {
          const url = await speakExample(wordAudio, spokenExample(example.english), accent);
          if (url === null) return { position: example.position, accent };
          // Skipped when an Operator changed the example meanwhile.
          const saved = await db
            .update(schema.grammarExample)
            .set({ [AUDIO_COLUMN[accent]]: url })
            .where(
              and(
                eq(schema.grammarExample.id, example.id),
                eq(schema.grammarExample.english, example.english),
                isNull(schema.grammarExample[AUDIO_COLUMN[accent]]),
              ),
            )
            .returning({ id: schema.grammarExample.id });
          return saved.length > 0 ? "made" : "skipped";
        }),
      );
      return {
        made: outcomes.filter((outcome) => outcome === "made").length,
        failed: outcomes.filter((outcome) => typeof outcome === "object"),
      };
    },

    /**
     * Publishes the draft or hidden Grammar Lesson `id` when it has an
     * explanation, at least one example, each with its English,
     * translation and audio in both accents, and exercises enough for a
     * Learner's first Grammar Run. Otherwise returns every reason it
     * cannot be published yet. A published lesson stays as it is.
     */
    async publishGrammarLesson(id: string): Promise<GrammarPublishResult> {
      return db.transaction(async (tx) => {
        // Locked so the draft cannot change while it is checked.
        const [row] = await tx
          .select({
            state: schema.grammarLesson.state,
            explanation: schema.grammarLesson.explanation,
            publishedAt: schema.grammarLesson.publishedAt,
          })
          .from(schema.grammarLesson)
          .where(eq(schema.grammarLesson.id, id))
          .for("update");
        if (!row) throw new Error(`No Grammar Lesson "${id}"`);
        if (row.state === "published") return { published: true };

        const reasons = publishBlockers(row.explanation, await readExamples(tx, id), await readExercises(tx, id));
        if (reasons.length > 0) return { published: false, reasons };
        await tx
          .update(schema.grammarLesson)
          // Published again after hiding, it keeps the date it was first published.
          .set({ state: "published", publishedAt: row.publishedAt ?? clock.now() })
          .where(eq(schema.grammarLesson.id, id));
        return { published: true };
      });
    },

    /**
     * Hides the published Grammar Lesson `id` from Learners until it is
     * published again. It keeps its place in its level, and Learners keep
     * their Grammar Runs of it.
     */
    async hideGrammarLesson(id: string): Promise<void> {
      const hidden = await db
        .update(schema.grammarLesson)
        .set({ state: "hidden" })
        .where(and(eq(schema.grammarLesson.id, id), eq(schema.grammarLesson.state, "published")))
        .returning({ id: schema.grammarLesson.id });
      if (hidden.length === 0) throw new Error("Only a published Grammar Lesson can be hidden");
    },

    /**
     * Swaps the Grammar Lesson `id` with the one before (`up`) or after it
     * (`down`) in its level, whatever their states. Nothing happens at
     * either end of the level.
     */
    async moveGrammarLesson(id: string, direction: "up" | "down"): Promise<void> {
      await db.transaction(async (tx) => {
        const [moving] = await tx
          .select({ level: schema.grammarLesson.level })
          .from(schema.grammarLesson)
          .where(eq(schema.grammarLesson.id, id));
        if (!moving) throw new Error(`No Grammar Lesson "${id}"`);
        // Locks the level so two moves at once cannot give two lessons one place.
        const locked = await tx
          .select({ id: schema.grammarLesson.id, position: schema.grammarLesson.position })
          .from(schema.grammarLesson)
          .where(eq(schema.grammarLesson.level, moving.level))
          .for("update");
        // Sorted once locked: rows a concurrent move changed come back in their old order.
        const level = locked.toSorted((a, b) => a.position - b.position);
        const at = level.findIndex((lesson) => lesson.id === id);
        const neighbour = level[direction === "up" ? at - 1 : at + 1];
        if (at === -1 || !neighbour) return;

        await tx
          .update(schema.grammarLesson)
          .set({ position: neighbour.position })
          .where(eq(schema.grammarLesson.id, id));
        await tx
          .update(schema.grammarLesson)
          .set({ position: level[at].position })
          .where(eq(schema.grammarLesson.id, neighbour.id));
      });
    },

    /** Every Grammar Lesson, by level, then in the order an Operator set. */
    async listGrammarLessons(): Promise<GrammarLessonSummary[]> {
      return db
        .select({
          id: schema.grammarLesson.id,
          slug: schema.grammarLesson.slug,
          title: schema.grammarLesson.title,
          level: schema.grammarLesson.level,
          state: schema.grammarLesson.state,
          exampleCount: count(schema.grammarExample.id),
        })
        .from(schema.grammarLesson)
        .leftJoin(schema.grammarExample, eq(schema.grammarExample.lessonId, schema.grammarLesson.id))
        .groupBy(schema.grammarLesson.id)
        .orderBy(asc(schema.grammarLesson.level), asc(schema.grammarLesson.position));
    },

    /** The Grammar Lesson `id` with its examples in order, or null when there is none. */
    async getGrammarLesson(id: string): Promise<GrammarLesson | null> {
      const [row] = await db
        .select({
          id: schema.grammarLesson.id,
          slug: schema.grammarLesson.slug,
          title: schema.grammarLesson.title,
          level: schema.grammarLesson.level,
          state: schema.grammarLesson.state,
          explanation: schema.grammarLesson.explanation,
          points: schema.grammarLesson.points,
        })
        .from(schema.grammarLesson)
        .where(eq(schema.grammarLesson.id, id));
      if (!row) return null;
      return { ...row, examples: await readExamples(db, id), exercises: await readExercises(db, id) };
    },
  };
}

const AUDIO_COLUMN = { uk: "audioUk", us: "audioUs" } as const;

/**
 * Where the audio of `spoken` in `accent` is stored. The text is hashed
 * exactly as written: letter case and punctuation change how TTS says it.
 */
function audioKey(spoken: string, accent: Accent): string {
  const hash = createHash("sha256").update(spoken).digest("hex");
  return `grammar/${accent}/${hash}.mp3`;
}

/** The URL of `spoken` said in `accent`, stored; null, with the error logged, when it cannot be made. */
async function speakExample(wordAudio: WordAudio, spoken: string, accent: Accent): Promise<string | null> {
  try {
    return await wordAudio.store.put(audioKey(spoken, accent), await wordAudio.synthesizer.speak(spoken, accent));
  } catch (error) {
    console.error(`No ${accent} audio for example sentence "${spoken}":`, error);
    return null;
  }
}

/** Why a Grammar Lesson with `explanation`, `examples` and `exercises` cannot be published yet. */
function publishBlockers(
  explanation: string,
  examples: GrammarExample[],
  exercises: GrammarExercise[],
): GrammarPublishBlocker[] {
  const reasons: GrammarPublishBlocker[] = [];
  if (!explanation) reasons.push({ kind: "no-explanation" });
  if (examples.length === 0) reasons.push({ kind: "no-examples" });
  for (const example of examples) {
    const missing = EXAMPLE_PARTS.filter((part) => !example[part]);
    if (missing.length > 0) reasons.push({ kind: "incomplete-example", position: example.position, missing });
  }
  for (const exercise of exercises) {
    const missing: GrammarExerciseText[] = [];
    if (!exercise.prompt) missing.push("prompt");
    if (exercise.kind === "rewrite" && !exercise.instruction) missing.push("instruction");
    if (exercise.kind === "choice" && exercise.options.some((option) => !option)) missing.push("options");
    if (!exercise.explanation) missing.push("explanation");
    if (missing.length > 0) reasons.push({ kind: "incomplete-exercise", position: exercise.position, missing });
  }
  const fit = exercises.filter(fitsFirstRun).length;
  if (fit < RUN_EXERCISES) reasons.push({ kind: "few-exercises", fit });
  return reasons;
}

/**
 * `exercises` tidied. Blank text is kept, as it only stops publishing.
 * Throws GrammarExerciseError listing every exercise not made as its kind needs.
 */
export function checkExercises(exercises: readonly GrammarExerciseInput[]): GrammarExerciseDraft[] {
  const problems: { position: number; problem: GrammarExerciseProblem }[] = [];
  const tidied = exercises.map((exercise, position): Tidied => {
    if (exercise.difficulty !== undefined && !EXERCISE_DIFFICULTIES.includes(exercise.difficulty)) {
      problems.push({ position, problem: "difficulty" });
    }
    if (exercise.kind === "gap") {
      const prompt = tidyLine(exercise.prompt);
      const answers = tidyAnswers(exercise.answers);
      if (prompt && gapCount(prompt) !== 1) problems.push({ position, problem: "gap-count" });
      else if (answers.length === 0) problems.push({ position, problem: "no-answers" });
      return { kind: "gap", prompt, answers, explanation: tidyLine(exercise.explanation) };
    }
    if (exercise.kind === "correction" || exercise.kind === "rewrite") {
      const prompt = tidyLine(exercise.prompt);
      const answers = tidyAnswers(exercise.answers);
      if (answers.length === 0) problems.push({ position, problem: "no-answers" });
      // Else a Learner who types the prompt again, as it is, would be right.
      else if (matchedAnswer(prompt, answers) !== null) problems.push({ position, problem: "prompt-accepted" });
      const explanation = tidyLine(exercise.explanation);
      if (exercise.kind === "correction") return { kind: "correction", prompt, answers, explanation };
      return { kind: "rewrite", prompt, instruction: tidyLine(exercise.instruction), answers, explanation };
    }
    if (exercise.kind === "order") {
      const pieces = exercise.pieces.map(tidyLine).filter(Boolean);
      const end = tidyLine(exercise.end);
      // Alike as the Grammar Run compares them, two orders are one; the first written is kept.
      const keys = new Set<string>();
      const orders = exercise.orders
        .map((order) => order.map(tidyLine).filter(Boolean))
        .filter((order) => {
          const key = orderKey(order);
          if (order.length === 0 || keys.has(key)) return false;
          keys.add(key);
          return true;
        });
      if (pieces.length < ORDER_PIECES_MIN) problems.push({ position, problem: "piece-count" });
      else if (hasWords(end)) problems.push({ position, problem: "end" });
      else if (orders.length === 0) problems.push({ position, problem: "no-orders" });
      else if (!orders.every((order) => usesEveryPiece(order, pieces))) {
        problems.push({ position, problem: "order-pieces" });
      }
      return { kind: "order", prompt: tidyLine(exercise.prompt), pieces, end, orders, explanation: tidyLine(exercise.explanation) };
    }
    if (exercise.kind === "cloze") {
      const prompt = tidyLine(exercise.prompt);
      const gaps = exercise.gaps.map(tidyAnswers);
      if (prompt && gapCount(prompt) < CLOZE_GAPS_MIN) problems.push({ position, problem: "few-gaps" });
      else if (prompt && gapCount(prompt) !== gaps.length) problems.push({ position, problem: "gap-answers" });
      else if (gaps.length === 0 || gaps.some((answers) => answers.length === 0)) {
        problems.push({ position, problem: "no-answers" });
      }
      return { kind: "cloze", prompt, gaps, explanation: tidyLine(exercise.explanation) };
    }
    if (exercise.kind === "judge") {
      const { correct } = exercise;
      const prompt = tidyLine(exercise.prompt);
      const corrections = correct ? [] : tidyAnswers(exercise.corrections);
      if (!correct && corrections.length === 0) problems.push({ position, problem: "no-corrections" });
      else if (matchedAnswer(prompt, corrections) !== null) problems.push({ position, problem: "prompt-accepted" });
      return { kind: "judge", prompt, correct, corrections, explanation: tidyLine(exercise.explanation) };
    }
    if (exercise.kind === "matching") {
      const pairs = exercise.pairs
        .map(({ left, right }) => ({ left: tidyLine(left), right: tidyLine(right) }))
        .filter(({ left, right }) => left || right);
      if (pairs.length < MATCHING_PAIRS_MIN) problems.push({ position, problem: "few-pairs" });
      else if (pairs.some(({ left, right }) => !hasWords(left) || !hasWords(right))) problems.push({ position, problem: "half-pair" });
      else if (hasAlike(pairs.map(({ left }) => left))) problems.push({ position, problem: "same-lefts" });
      else if (hasAlike(pairs.map(({ right }) => right))) problems.push({ position, problem: "same-rights" });
      return { kind: "matching", prompt: tidyLine(exercise.prompt), pairs, explanation: tidyLine(exercise.explanation) };
    }
    if (exercise.kind !== "choice") throw new Error(`No Grammar Exercise kind "${(exercise as { kind: string }).kind}"`);
    const options = exercise.options.map(tidyLine);
    // Lowercased here: the same words in another case would be two right answers.
    const said = options.filter(Boolean).map((option) => option.toLowerCase());
    if (options.length !== CHOICE_OPTIONS) problems.push({ position, problem: "option-count" });
    else if (!Number.isInteger(exercise.answer) || exercise.answer < 0 || exercise.answer >= options.length) {
      problems.push({ position, problem: "answer" });
    } else if (new Set(said).size !== said.length) problems.push({ position, problem: "same-options" });
    return {
      kind: exercise.kind,
      prompt: tidyLine(exercise.prompt),
      options,
      answer: exercise.answer,
      explanation: tidyLine(exercise.explanation),
    };
  });
  if (problems.length > 0) throw new GrammarExerciseError(problems);
  return tidied.map((exercise, i) => {
    const { id, difficulty = EXERCISE_DIFFICULTIES[0], point = null } = exercises[i];
    return { ...exercise, id, difficulty, point };
  });
}

/** `answers` tidied, without blanks. Written alike as typedAnswerKey compares them, two are one; the first is kept. */
function tidyAnswers(answers: readonly string[]): string[] {
  const keys = new Set<string>();
  return answers.map(tidyLine).filter((answer) => {
    const key = typedAnswerKey(answer);
    if (isTypedAnswerBlank(answer) || keys.has(key)) return false;
    keys.add(key);
    return true;
  });
}

/** Whether two of `texts` are alike as typed answers are graded, so that either would do in place of the other. */
function hasAlike(texts: string[]): boolean {
  return texts.some((text, i) => matchedAnswer(text, texts.slice(0, i)) !== null);
}

/**
 * `exercises` of a lesson that teaches `points`, each about one of them:
 * the first when it has none. Throws GrammarExercisePointError listing
 * those about any other.
 */
function placeInPoints(exercises: GrammarExerciseDraft[], points: readonly string[]): GrammarExerciseDraft[] {
  const untaught = new Map<string, number[]>();
  exercises.forEach(({ point }, position) => {
    if (point === null || points.includes(point)) return;
    untaught.set(point, [...(untaught.get(point) ?? []), position]);
  });
  if (untaught.size > 0) {
    throw new GrammarExercisePointError([...untaught].map(([point, positions]) => ({ point, positions })));
  }
  return exercises.map((exercise) => ({ ...exercise, point: exercise.point ?? points[0] ?? null }));
}

function checkDetails(input: GrammarLessonDetails): GrammarLessonDetails {
  if (!GRAMMAR_LEVELS.includes(input.level)) throw new Error(`No grammar level "${input.level}"`);
  return { title: tidyTitle(input.title), level: input.level };
}

/** `points`, each once. Throws when one is not in the catalogue. */
function checkPoints(points: readonly string[]): string[] {
  const unknown = points.find((point) => grammarPointName(point) === null);
  if (unknown !== undefined) throw new Error(`No Grammar Point "${unknown}"`);
  return [...new Set(points)];
}

/** `examples` tidied. Throws GrammarExampleError listing those whose marks are not paired. */
function checkExamples(examples: readonly GrammarExampleInput[]): GrammarExampleInput[] {
  const tidied = examples.map(({ english, vietnamese }) => ({
    english: tidyLine(english),
    vietnamese: tidyLine(vietnamese),
  }));
  const unpaired = tidied.flatMap(({ english }, i) => (exampleParts(english) ? [] : [i]));
  if (unpaired.length > 0) throw new GrammarExampleError(unpaired);
  return tidied;
}

/**
 * The Grammar Lesson `id`, in any state. Call it in a transaction: it
 * locks the lesson so it cannot be published or hidden while it changes.
 */
async function lockLesson(db: Db, id: string) {
  const [row] = await db
    .select({
      state: schema.grammarLesson.state,
      slug: schema.grammarLesson.slug,
      title: schema.grammarLesson.title,
      level: schema.grammarLesson.level,
      points: schema.grammarLesson.points,
    })
    .from(schema.grammarLesson)
    .where(eq(schema.grammarLesson.id, id))
    .for("update");
  if (!row) throw new Error(`No Grammar Lesson "${id}"`);
  return row;
}

/**
 * Writes `exercises` as every exercise of the lesson `lessonId`, in order.
 * Each that has the id of one the lesson has changes that one in place;
 * the others are new, and those the lesson has no more are removed. The
 * Grammar Runs under way it leaves unfair are cancelled, and the exercises
 * that make them so are asked anew in Grammar Review. Call it in a
 * transaction with the lesson locked, so no run begins meanwhile.
 */
async function writeExercises(db: Db, lessonId: string, exercises: GrammarExerciseDraft[]) {
  const saved = await readExercises(db, lessonId);
  const cancelling = exercisesCancellingRuns(saved, exercises);
  if (cancelling.length > 0) {
    // Gone first, so no Learner answers an exercise about to go. Completed runs keep
    // their score on the run, while their answers go with the exercises.
    // Mixed Grammar Runs have exercises of the lesson too, so not only its own runs go.
    await db
      .delete(schema.grammarRun)
      .where(
        and(
          isNull(schema.grammarRun.completedAt),
          arrayOverlaps(schema.grammarRun.exerciseIds, cancelling),
        ),
      );
    // Asked anew in Grammar Review: an answer to one as it was shown before would be marked wrongly.
    await db
      .update(schema.grammarReview)
      .set({ showing: null })
      .where(inArray(schema.grammarReview.exerciseId, cancelling));
  }

  const left = new Set(saved.map(({ id }) => id));
  const placed = exercises.map((exercise, position) => {
    // Given twice, an id is the first one's.
    const known = exercise.id !== undefined && left.delete(exercise.id);
    return { id: known ? exercise.id : undefined, position, ...exerciseRow(exercise) };
  });
  if (left.size > 0) await db.delete(schema.grammarExercise).where(inArray(schema.grammarExercise.id, [...left]));
  // Out of the way first, below 0: no two exercises of a lesson may share a place, even for a moment.
  await db
    .update(schema.grammarExercise)
    .set({ position: sql`-1 - ${schema.grammarExercise.position}` })
    .where(eq(schema.grammarExercise.lessonId, lessonId));
  for (const { id, ...row } of placed) {
    if (id) await db.update(schema.grammarExercise).set(row).where(eq(schema.grammarExercise.id, id));
    else await db.insert(schema.grammarExercise).values({ lessonId, ...row });
  }
}

/** What exerciseKey tells exercises apart by. */
export type ExerciseIdentity = Pick<GrammarExerciseInput, "kind" | "prompt"> & {
  instruction?: string;
  pairs?: readonly Pick<GrammarPair, "left">[];
};

/**
 * What two exercises of a content file, or one of a file and one of a
 * lesson, have alike when they are the same one: their kind and prompt,
 * for rewriting ones what to do, as one sentence may be rewritten in several
 * ways, and for matching ones their left halves in any order, as many are told to do the same.
 */
export function exerciseKey(exercise: ExerciseIdentity): string {
  const { kind, prompt, instruction = "", pairs = [] } = exercise;
  const more = kind === "rewrite" ? [instruction] : kind === "matching" ? pairs.map(({ left }) => left).sort() : [];
  return [kind, ...[prompt, ...more].map(tidyLine)].join("\n");
}

/** What mergeExercises did to a lesson. */
export type ExercisesMerged = {
  added: number;
  /** How many exercises it had were given another difficulty or Grammar Point. */
  updated: number;
  /** The Grammar Points given that the lesson does not teach. */
  untaught: string[];
};

/**
 * Adds to the lesson `lessonId`, after those it has, each of `exercises`
 * it lacks, told apart by exerciseKey. Each it has gets the difficulty
 * and Grammar Point given, when given, and is otherwise left as it is, so
 * no Grammar Run is cancelled. Given a point the lesson does not teach,
 * one it has keeps its own, and one it lacks is left out.
 */
export async function mergeExercises(
  db: Db,
  lessonId: string,
  exercises: readonly GrammarExerciseInput[],
): Promise<ExercisesMerged> {
  const tidied = checkExercises(exercises);
  return db.transaction(async (tx) => {
    const { points } = await lockLesson(tx, lessonId);
    const saved = await readExercises(tx, lessonId);
    const known = new Map(saved.map((exercise) => [exerciseKey(exercise), exercise]));
    const merged: ExercisesMerged = { added: 0, updated: 0, untaught: [] };
    let position = (saved.at(-1)?.position ?? -1) + 1;
    for (const [i, exercise] of tidied.entries()) {
      const { point } = exercise;
      const taught = point === null || points.includes(point);
      if (!taught && !merged.untaught.includes(point)) merged.untaught.push(point);
      const old = known.get(exerciseKey(exercise));
      if (!old) {
        if (!taught) continue;
        const [placed] = placeInPoints([exercise], points);
        await tx.insert(schema.grammarExercise).values({ lessonId, position: position++, ...exerciseRow(placed) });
        merged.added++;
        continue;
      }
      const next = { difficulty: exercises[i].difficulty ?? old.difficulty, point: (taught && point) || old.point };
      if (next.difficulty === old.difficulty && next.point === old.point) continue;
      await tx.update(schema.grammarExercise).set(next).where(eq(schema.grammarExercise.id, old.id));
      merged.updated++;
    }
    return merged;
  });
}

/**
 * Makes the lesson `lessonId` teach `points` when it teaches none, its
 * exercises about the first of them. Returns whether it taught none.
 */
export async function givePoints(db: Db, lessonId: string, points: readonly string[]): Promise<boolean> {
  const checked = checkPoints(points);
  return db.transaction(async (tx) => {
    // Checked with the lesson locked, so points an Operator is saving are not lost.
    if ((await lockLesson(tx, lessonId)).points.length > 0) return false;
    await tx.update(schema.grammarLesson).set({ points: checked }).where(eq(schema.grammarLesson.id, lessonId));
    await tx
      .update(schema.grammarExercise)
      .set({ point: checked[0] })
      .where(and(eq(schema.grammarExercise.lessonId, lessonId), isNull(schema.grammarExercise.point)));
    return true;
  });
}

/** What a row of `exercise` holds beyond its lesson and position. */
function exerciseRow(exercise: GrammarExerciseDraft) {
  const { kind, prompt, explanation, difficulty, point } = exercise;
  return { kind, prompt, data: exerciseData(exercise), explanation, difficulty, point };
}

/**
 * A slug for a lesson named `details`: its title and level, so the same
 * grammar point at two levels reads apart, as "thi-hien-tai-don-a1".
 */
function lessonSlug(db: Db, details: GrammarLessonDetails) {
  return freeSlug(
    db,
    schema.grammarLesson,
    schema.grammarLesson.slug,
    `${details.title} ${details.level}`,
    "bai-ngu-phap",
  );
}

/** The position after every lesson of `level`. */
async function endOfLevel(db: Db, level: GrammarLevel): Promise<number> {
  const [row] = await db
    .select({ last: max(schema.grammarLesson.position) })
    .from(schema.grammarLesson)
    .where(eq(schema.grammarLesson.level, level));
  return (row?.last ?? -1) + 1;
}

async function readExamples(db: Db, lessonId: string): Promise<GrammarExample[]> {
  return db
    .select({
      position: schema.grammarExample.position,
      english: schema.grammarExample.english,
      vietnamese: schema.grammarExample.vietnamese,
      audioUk: schema.grammarExample.audioUk,
      audioUs: schema.grammarExample.audioUs,
    })
    .from(schema.grammarExample)
    .where(eq(schema.grammarExample.lessonId, lessonId))
    .orderBy(asc(schema.grammarExample.position));
}

async function readExercises(db: Db, lessonId: string): Promise<GrammarExercise[]> {
  const rows = await db
    .select({
      id: schema.grammarExercise.id,
      position: schema.grammarExercise.position,
      prompt: schema.grammarExercise.prompt,
      data: schema.grammarExercise.data,
      explanation: schema.grammarExercise.explanation,
      difficulty: schema.grammarExercise.difficulty,
      point: schema.grammarExercise.point,
    })
    .from(schema.grammarExercise)
    .where(eq(schema.grammarExercise.lessonId, lessonId))
    .orderBy(asc(schema.grammarExercise.position));
  return rows.map(({ data, ...row }) => ({ ...row, ...data }));
}

/** What `exercise` keeps beyond its prompt and explanation. */
function exerciseData(exercise: Tidied): schema.GrammarExerciseDataRow {
  switch (exercise.kind) {
    case "choice":
      return { kind: exercise.kind, options: exercise.options, answer: exercise.answer };
    case "gap":
    case "correction":
      return { kind: exercise.kind, answers: exercise.answers };
    case "rewrite":
      return { kind: exercise.kind, instruction: exercise.instruction, answers: exercise.answers };
    case "order":
      return { kind: exercise.kind, pieces: exercise.pieces, end: exercise.end, orders: exercise.orders };
    case "cloze":
      return { kind: exercise.kind, gaps: exercise.gaps };
    case "judge":
      return { kind: exercise.kind, correct: exercise.correct, corrections: exercise.corrections };
    case "matching":
      return { kind: exercise.kind, pairs: exercise.pairs };
  }
}

/** A Grammar Exercise checked and tidied, before it has a position; with an id when it was given one. */
type GrammarExerciseDraft = Unplaced<GrammarExercise>;
type Unplaced<E> = E extends unknown ? Omit<E, "id" | "position"> & { id?: string } : never;
/** What of a Grammar Exercise its kind says how to tidy. */
type Tidied = TextOf<GrammarExercise>;
type TextOf<E> = E extends unknown ? Omit<E, "id" | "position" | "difficulty" | "point"> : never;
