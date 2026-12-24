import { and, eq, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { tidyTitle } from "./content-text";
import type { ContentFile } from "./curated-deck-file";
import {
  checkPoints,
  GRAMMAR_LEVELS,
  grammarLessonEditing,
  type GrammarLevel,
  type GrammarPublishBlocker,
} from "./grammar-lesson";
import { isGrammarPointKey, type GrammarPointKey } from "./grammar-point";
import { exampleParts } from "./grammar-text";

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
  /** Lessons it published, new or left as drafts by an earlier run. */
  published: string[];
  /** Lessons already there that had no Grammar Point, and were given those of their file. */
  givenPoints: string[];
  /** Lessons that stay drafts, with why: most often audio that could not be made. */
  unpublished: { lesson: string; reasons: GrammarPublishBlocker[] }[];
};

type LessonFile = {
  title: string;
  level: GrammarLevel;
  points: GrammarPointKey[];
  explanation: string;
  examples: { english: string; vietnamese: string }[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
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
    const { title, level, points, explanation, examples } = content;
    const before = problems.length;
    if (!isText(title)) problem("title", "must not be blank");
    if (!GRAMMAR_LEVELS.includes(level as GrammarLevel)) problem("level", `must be one of ${GRAMMAR_LEVELS.join(", ")}`);
    if (!Array.isArray(points) || points.length === 0) {
      problem("points", "must be a list of at least one Grammar Point");
    } else {
      points.forEach((key, i) => {
        if (isGrammarPointKey(key)) return;
        problem(`points[${i}]`, `no Grammar Point ${JSON.stringify(key)} in packages/core/src/grammar-point.ts`);
      });
    }
    if (!isText(explanation)) problem("explanation", "must not be blank");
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
    if (problems.length > before) continue;
    const key = `${level}\n${tidyTitle(title as string).toLowerCase()}`;
    const other = seen.get(key);
    if (other) {
      problem("title", `${level} already has this lesson, in ${other}`);
      continue;
    }
    seen.set(key, source);
    lessons.push(content as LessonFile);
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
     * again. A lesson already there, in any state, is given the Grammar
     * Points of its file when it has none, and is otherwise left as it is.
     * Throws GrammarImportValidationError, with nothing imported, when any
     * file is wrong.
     */
    async importGrammarLessons(files: ContentFile[]): Promise<GrammarImportSummary> {
      const problems: string[] = [];
      const lessons = parseLessonFiles(files, problems);
      if (problems.length > 0) throw new GrammarImportValidationError(problems);

      const editing = grammarLessonEditing(deps);
      const summary: GrammarImportSummary = { created: [], published: [], givenPoints: [], unpublished: [] };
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
            })
            .from(schema.grammarLesson)
        ).map((row) => [`${row.level}\n${row.title.toLowerCase()}`, row]),
      );

      for (const lesson of lessons) {
        const title = tidyTitle(lesson.title);
        const name = `${lesson.level}/${title}`;
        let found = existing.get(`${lesson.level}\n${title.toLowerCase()}`);
        if (!found) {
          const { id } = await editing.createGrammarLesson(lesson);
          await editing.saveGrammarLesson(id, lesson);
          summary.created.push(name);
          found = { id, title, level: lesson.level, state: "draft" };
        } else {
          const given = await db
            .update(schema.grammarLesson)
            .set({ points: checkPoints(lesson.points) })
            .where(and(eq(schema.grammarLesson.id, found.id), eq(schema.grammarLesson.points, sql`'[]'::jsonb`)))
            .returning({ id: schema.grammarLesson.id });
          if (given.length > 0) summary.givenPoints.push(name);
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
