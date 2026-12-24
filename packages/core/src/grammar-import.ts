import { and, eq, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { tidyTitle } from "./content-text";
import type { ContentFile } from "./curated-deck-file";
import {
  checkExercises,
  checkPoints,
  GRAMMAR_LEVELS,
  GrammarExerciseError,
  grammarLessonEditing,
  type GrammarExerciseInput,
  type GrammarLevel,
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
  /** Lessons it already had, with no exercises until it added theirs. */
  exercisesAdded: string[];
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

/**
 * A Grammar Exercise as a file writes it, or null with what is wrong told
 * to `problem`. A word order one gives only its right orders: its pieces
 * are those of the first, and it ends in a full stop unless `end` says otherwise.
 */
function parseExercise(value: unknown, problem: (path: string, message: string) => void): GrammarExerciseInput | null {
  if (!isObject(value)) {
    problem("", "must be an object");
    return null;
  }
  const { kind, prompt, explanation, options, answer, answers, orders, end = "." } = value;
  if (!isText(prompt)) return problem(".prompt", "must not be blank"), null;
  if (!isText(explanation)) return problem(".explanation", "must not be blank"), null;
  switch (kind) {
    case "choice":
      if (!isTextList(options)) return problem(".options", "must be a list of texts"), null;
      if (typeof answer !== "number") return problem(".answer", "must be the index of the right option"), null;
      return { kind, prompt, explanation, options, answer };
    case "gap":
      if (!isTextList(answers)) return problem(".answers", "must be a list of texts"), null;
      return { kind, prompt, explanation, answers };
    case "order":
      if (!Array.isArray(orders) || orders.length === 0 || !orders.every(isTextList)) {
        return problem(".orders", "must be a list of at least one list of texts"), null;
      }
      if (typeof end !== "string") return problem(".end", "must be a text"), null;
      return { kind, prompt, explanation, pieces: orders[0], orders, end };
    default:
      return problem(".kind", "must be one of choice, gap, order"), null;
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
      exercises.forEach((value, i) => {
        const exercise = parseExercise(value, (path, message) => problem(`exercises[${i}]${path}`, message));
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
     * keeps its examples. One with no exercises yet also gets those of its
     * file; one that has some keeps them, so no Grammar Run is cancelled.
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
      const summary: GrammarImportSummary = { created: [], updated: [], exercisesAdded: [], pointsAdded: [], published: [], unpublished: [] };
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
        } else if (lesson.points.length > 0) {
          // Only while it has none, checked as it is written, so points an Operator is saving are not lost.
          const given = await db
            .update(schema.grammarLesson)
            .set({ points: checkPoints(lesson.points) })
            .where(and(eq(schema.grammarLesson.id, found.id), sql`cardinality(${schema.grammarLesson.points}) = 0`))
            .returning({ id: schema.grammarLesson.id });
          if (given.length > 0) summary.pointsAdded.push(name);
        }
        if (update && found.explanation !== explanation) {
          await db.update(schema.grammarLesson).set({ explanation }).where(eq(schema.grammarLesson.id, found.id));
          summary.updated.push(name);
        }
        if (update && lesson.exercises.length > 0) {
          const saved = await editing.getGrammarLesson(found.id);
          if (saved && saved.exercises.length === 0) {
            await editing.saveGrammarLesson(found.id, { ...saved, exercises: lesson.exercises });
            summary.exercisesAdded.push(name);
          }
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
