import { eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { tidyTitle } from "./content-text";
import type { ContentFile } from "./curated-deck-file";
import {
  checkExercises,
  EXERCISE_DIFFICULTIES,
  exerciseKey,
  givePoints,
  GRAMMAR_LEVELS,
  GrammarExerciseError,
  grammarLessonEditing,
  mergeExercises,
  type ExerciseIdentity,
  type GrammarExerciseDifficulty,
  type GrammarExerciseInput,
  type GrammarLevel,
  type GrammarPair,
  type GrammarPublishBlocker,
} from "./grammar-lesson";
import { grammarPointName } from "./grammar-point";
import { exampleParts, tidyExplanation } from "./grammar-text";

/** Thrown, with nothing imported, when any Grammar Lesson file is wrong. */
export class GrammarImportValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Grammar Lesson files have ${problems.length} problem(s)`);
    this.name = "GrammarImportValidationError";
  }
}

/** What an import did, each lesson named "level/title". */
export type GrammarImportSummary = {
  /** Lessons it created. */
  created: string[];
  /** Lessons it already had whose explanation it replaced. */
  updated: string[];
  /** Lessons it already had that it gave exercises of their files they lacked. */
  exercisesAdded: string[];
  /** Lessons it already had with exercises it gave the difficulty or Grammar Point of their files. */
  exercisesUpdated: string[];
  /**
   * Lessons it already had that do not teach these `points` of their files: exercises
   * about them the lesson lacked were left out, and those it had keep their own point.
   */
  pointsNotTaught: { lesson: string; points: string[] }[];
  /** Lessons it already had, teaching no Grammar Point until it added those of their files. */
  pointsAdded: string[];
  /** Lessons it published, new or left as drafts by an earlier run. */
  published: string[];
  /** Lessons that stay drafts, with why: most often audio that could not be made. */
  unpublished: { lesson: string; reasons: GrammarPublishBlocker[] }[];
};

type LessonFile = {
  title: string;
  level: GrammarLevel;
  explanation: string;
  points: string[];
  examples: { english: string; vietnamese: string }[];
  exercises: GrammarExerciseInput[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText);
}

function isPairList(value: unknown): value is GrammarPair[] {
  return Array.isArray(value) && value.every((pair) => isObject(pair) && isText(pair.left) && isText(pair.right));
}

/** What more than its kind and prompt exerciseKey tells an exercise of each kind apart by. */
const KEY_PARTS: Partial<Record<GrammarExerciseInput["kind"], string>> = { rewrite: "instruction", matching: "left halves" };

/** Whether `value` has all exerciseKey tells an exercise of its kind apart by. */
function hasKey(value: unknown): value is ExerciseIdentity {
  if (!isObject(value) || !isText(value.prompt)) return false;
  if (value.kind === "rewrite") return isText(value.instruction);
  return value.kind !== "matching" || isPairList(value.pairs);
}

/**
 * A Grammar Exercise as a file of a lesson teaching `points` writes it, or
 * null with what is wrong told to `problem`. Its difficulty and Grammar
 * Point may be left out. A word order one gives only its right orders: its pieces
 * are those of the first, and it ends in a full stop unless `end` says otherwise.
 */
function parseExercise(
  value: unknown,
  points: readonly string[],
  problem: (path: string, message: string) => void,
): GrammarExerciseInput | null {
  if (!isObject(value)) {
    problem("", "must be an object");
    return null;
  }
  const { kind, prompt, explanation, difficulty, point, instruction, options, answer, answers, orders, end = ".", gaps, correct, corrections, pairs } =
    value;
  if (!isText(prompt)) return problem(".prompt", "must not be blank"), null;
  if (!isText(explanation)) return problem(".explanation", "must not be blank"), null;
  const rightDifficulty = difficulty === undefined || EXERCISE_DIFFICULTIES.includes(difficulty as GrammarExerciseDifficulty);
  const rightPoint = point === undefined || points.includes(point as string);
  if (!rightDifficulty) problem(".difficulty", "must be 1, 2 or 3");
  if (!rightPoint) problem(".point", "must be one of the points of the lesson");
  if (!rightDifficulty || !rightPoint) return null;
  const shared = {
    prompt,
    explanation,
    difficulty: difficulty as GrammarExerciseDifficulty | undefined,
    point: point as string | undefined,
  };
  switch (kind) {
    case "choice":
      if (!isTextList(options)) return problem(".options", "must be a list of texts"), null;
      if (typeof answer !== "number") return problem(".answer", "must be the index of the right option"), null;
      return { ...shared, kind, options, answer };
    case "gap":
    case "correction":
      if (!isTextList(answers)) return problem(".answers", "must be a list of texts"), null;
      return { ...shared, kind, answers };
    case "rewrite":
      if (!isText(instruction)) return problem(".instruction", "must not be blank"), null;
      if (!isTextList(answers)) return problem(".answers", "must be a list of texts"), null;
      return { ...shared, kind, instruction, answers };
    case "order":
      if (!Array.isArray(orders) || orders.length === 0 || !orders.every(isTextList)) {
        return problem(".orders", "must be a list of at least one list of texts"), null;
      }
      if (typeof end !== "string") return problem(".end", "must be a text"), null;
      return { ...shared, kind, pieces: orders[0], orders, end };
    case "cloze":
      if (!Array.isArray(gaps) || !gaps.every(isTextList)) {
        return problem(".gaps", "must be a list, for each gap, of a list of texts"), null;
      }
      return { ...shared, kind, gaps };
    case "judge":
      if (typeof correct !== "boolean") return problem(".correct", "must be true or false"), null;
      if (correct) {
        if (corrections !== undefined) return problem(".corrections", "must be left out, as the sentence is correct"), null;
        return { ...shared, kind, correct, corrections: [] };
      }
      if (!isTextList(corrections)) return problem(".corrections", "must be a list of texts, as the sentence is wrong"), null;
      return { ...shared, kind, correct, corrections };
    case "matching":
      if (!isPairList(pairs)) return problem(".pairs", "must be a list of pairs, each with a left and a right text"), null;
      return { ...shared, kind, pairs };
    default:
      return problem(".kind", "must be one of choice, gap, order, correction, rewrite, cloze, judge, matching"), null;
  }
}

/** Checks each Grammar Lesson file, adding what is wrong with it to `problems`. */
function parseLessonFiles(files: ContentFile[], problems: string[]): LessonFile[] {
  const lessons: LessonFile[] = [];
  const seen = new Map<string, string>();
  for (const { source, content } of files) {
    const problem = (path: string, message: string) => problems.push(`${source}: ${path ? `${path}: ` : ""}${message}`);
    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }
    const { title, level, explanation, points = [], examples, exercises = [] } = content;
    const before = problems.length;
    if (!isText(title)) problem("title", "must not be blank");
    if (!GRAMMAR_LEVELS.includes(level as GrammarLevel)) problem("level", `must be one of ${GRAMMAR_LEVELS.join(", ")}`);
    if (!isText(explanation)) problem("explanation", "must not be blank");
    if (!isTextList(points)) {
      problem("points", "must be a list of Grammar Point codes");
    } else {
      points.forEach((point, i) => {
        if (grammarPointName(point) === null) problem(`points[${i}]`, `there is no Grammar Point "${point}"`);
      });
    }
    if (!Array.isArray(examples) || examples.length === 0) {
      problem("examples", "must be a list of at least one example");
    } else {
      examples.forEach((example, i) => {
        if (!isObject(example)) return problem(`examples[${i}]`, "must be an object");
        if (!isText(example.english)) problem(`examples[${i}].english`, "must not be blank");
        else if (!exampleParts(example.english)) problem(`examples[${i}].english`, "has a ** mark that is not closed");
        if (!isText(example.vietnamese)) problem(`examples[${i}].vietnamese`, "must not be blank");
      });
    }
    const parsed: GrammarExerciseInput[] = [];
    if (!Array.isArray(exercises)) {
      problem("exercises", "must be a list");
    } else {
      const taught = isTextList(points) ? points : [];
      const places = new Map<string, number>();
      exercises.forEach((value, i) => {
        // Told apart by exerciseKey when imported again, no two may have it alike.
        if (hasKey(value)) {
          const key = exerciseKey(value);
          const same = places.get(key);
          if (same !== undefined) {
            const part = KEY_PARTS[value.kind];
            const alike = part ? `kind, prompt and ${part}` : "kind and prompt";
            return problem(`exercises[${i}]`, `has the ${alike} of exercises[${same}]`);
          }
          places.set(key, i);
        }
        const exercise = parseExercise(value, taught, (path, message) => problem(`exercises[${i}]${path}`, message));
        if (exercise) parsed.push(exercise);
      });
      // Only when every one parsed, so that positions are those of the file.
      if (parsed.length === exercises.length) {
        try {
          checkExercises(parsed);
        } catch (error) {
          if (!(error instanceof GrammarExerciseError)) throw error;
          for (const { position, problem: wrong } of error.problems) problem(`exercises[${position}]`, wrong);
        }
      }
    }
    if (problems.length > before) continue;
    const key = `${level}\n${tidyTitle(title as string).toLowerCase()}`;
    const other = seen.get(key);
    if (other) {
      problem("title", `${level} already has this lesson, in ${other}`);
      continue;
    }
    seen.set(key, source);
    lessons.push({ ...(content as LessonFile), points: points as string[], exercises: parsed });
  }
  return lessons;
}

/** Importing Grammar Lessons from content files, for scripts. */
export function grammarImport(deps: CoreDeps) {
  const { db } = deps;
  return {
    /**
     * Creates each Grammar Lesson of `files` that its level has no lesson
     * of the same title yet, at the end of its level in the order of
     * `files`. Then makes the audio of every one still a draft and
     * publishes it, so a run left short of audio is finished by running
     * again. A lesson already there that teaches no Grammar Point gets those
     * of its file, and one that has some keeps them. Lessons already
     * published or hidden are otherwise left as they are, unless `update`
     * is set: then every lesson already there gets the
     * explanation of its file, over any change an Operator made to it, and
     * keeps its examples. It also gets the exercises of its file it lacks,
     * and those it has get the difficulty and Grammar Point the file gives
     * them; none is reworded or removed, so no Grammar Run is cancelled. An
     * exercise is known by its kind and prompt, a rewriting one by its
     * instruction too and a matching one by its left halves, so one an
     * Operator changed any of these of is added again.
     * Throws GrammarImportValidationError, with nothing imported, when any
     * file is wrong.
     */
    async importGrammarLessons(
      files: ContentFile[],
      { update = false }: { update?: boolean } = {},
    ): Promise<GrammarImportSummary> {
      const problems: string[] = [];
      const lessons = parseLessonFiles(files, problems);
      if (problems.length > 0) throw new GrammarImportValidationError(problems);

      const editing = grammarLessonEditing(deps);
      const summary: GrammarImportSummary = { created: [], updated: [], exercisesAdded: [], exercisesUpdated: [], pointsNotTaught: [], pointsAdded: [], published: [], unpublished: [] };
      // Lowercased here, not by the database: under its "C" collation lower()
      // leaves "Đ" as it is.
      const existing = new Map(
        (
          await db
            .select({
              id: schema.grammarLesson.id,
              title: schema.grammarLesson.title,
              level: schema.grammarLesson.level,
              state: schema.grammarLesson.state,
              explanation: schema.grammarLesson.explanation,
            })
            .from(schema.grammarLesson)
        ).map((row) => [`${row.level}\n${row.title.toLowerCase()}`, row]),
      );

      for (const lesson of lessons) {
        const title = tidyTitle(lesson.title);
        const name = `${lesson.level}/${title}`;
        const explanation = tidyExplanation(lesson.explanation);
        let found = existing.get(`${lesson.level}\n${title.toLowerCase()}`);
        if (!found) {
          const { id } = await editing.createGrammarLesson(lesson);
          await editing.saveGrammarLesson(id, lesson);
          summary.created.push(name);
          found = { id, title, level: lesson.level, state: "draft", explanation };
        } else if (lesson.points.length > 0 && (await givePoints(db, found.id, lesson.points))) {
          summary.pointsAdded.push(name);
        }
        if (update && found.explanation !== explanation) {
          await db.update(schema.grammarLesson).set({ explanation }).where(eq(schema.grammarLesson.id, found.id));
          summary.updated.push(name);
        }
        if (update && lesson.exercises.length > 0) {
          const { added, updated, untaught } = await mergeExercises(db, found.id, lesson.exercises);
          if (added > 0) summary.exercisesAdded.push(name);
          if (updated > 0) summary.exercisesUpdated.push(name);
          if (untaught.length > 0) summary.pointsNotTaught.push({ lesson: name, points: untaught });
        }
        if (found.state !== "draft") continue;
        if (deps.wordAudio) await editing.generateGrammarAudio(found.id);
        const result = await editing.publishGrammarLesson(found.id);
        if (result.published) summary.published.push(name);
        else summary.unpublished.push({ lesson: name, reasons: result.reasons });
      }
      return summary;
    },
  };
}
