import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import { tidyTitle } from "./content-text";
import type { ContentFile } from "./curated-deck-file";
import {
  checkExamples,
  endOfLevel,
  GRAMMAR_LEVELS,
  GrammarExampleError,
  grammarLessonEditing,
  lessonSlug,
  type GrammarExampleInput,
  type GrammarLevel,
} from "./grammar-lesson";
import { tidyExplanation } from "./grammar-text";

/** Thrown, with nothing imported, when any Grammar Lesson file is wrong. */
export class GrammarImportValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Grammar Lesson files have ${problems.length} problem(s)`);
    this.name = "GrammarImportValidationError";
  }
}

/**
 * What an import did: how many Grammar Lessons it created and published,
 * the ones it created but left as drafts, and the ones that already existed.
 */
export type GrammarImportSummary = { created: number; published: number; drafts: string[]; skipped: string[] };

type LessonFile = {
  source: string;
  title: string;
  level: GrammarLevel;
  explanation: string;
  examples: GrammarExampleInput[];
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
  for (const { source, content } of files) {
    const problem = (path: string, message: string) => problems.push(`${source}: ${path ? `${path}: ` : ""}${message}`);
    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }
    const { title, level, explanation, examples } = content;
    const before = problems.length;
    if (!isText(title)) problem("title", "must not be blank");
    if (!GRAMMAR_LEVELS.includes(level as GrammarLevel)) problem("level", `must be one of ${GRAMMAR_LEVELS.join(", ")}`);
    if (!isText(explanation)) problem("explanation", "must not be blank");
    // Create-only: exercises in a file would be lost for good once its lesson exists.
    if ("exercises" in content) problem("exercises", "Grammar Exercises cannot be imported yet");
    if (!Array.isArray(examples) || examples.length === 0) {
      problem("examples", "must be a list of at least one example");
      continue;
    }
    examples.forEach((example: unknown, i) => {
      const at = `examples[${i}]`;
      if (!isObject(example)) return problem(at, "must be an object");
      if (!isText(example.english)) problem(`${at}.english`, "must not be blank");
      if (!isText(example.vietnamese)) problem(`${at}.vietnamese`, "must not be blank");
    });
    if (problems.length > before) continue;

    let checked: GrammarExampleInput[];
    try {
      checked = checkExamples(examples as GrammarExampleInput[]);
    } catch (error) {
      if (!(error instanceof GrammarExampleError)) throw error;
      for (const i of error.positions) problem(`examples[${i}].english`, "has ** marks that are not paired");
      continue;
    }
    lessons.push({
      source,
      title: tidyTitle(title as string),
      level: level as GrammarLevel,
      explanation: tidyExplanation(explanation as string),
      examples: checked,
    });
  }

  // Two files for one lesson would leave which one counts to chance.
  const seen = new Map<string, string>();
  for (const { source, title, level } of lessons) {
    const key = lessonKey(level, title);
    const other = seen.get(key);
    if (other) problems.push(`${source}: title: "${title}" is already used at ${level} by ${other}`);
    else seen.set(key, source);
  }
  return lessons;
}

/** Lowercased here, not by the database: under its "C" collation lower() leaves "Đ" as it is. */
function lessonKey(level: string, title: string): string {
  return `${level}\n${title.toLowerCase()}`;
}

/** Bringing Grammar Lessons in from content files, as a script does. */
export function grammarImport(deps: CoreDeps) {
  const { db, clock } = deps;
  const editing = grammarLessonEditing(deps);
  return {
    /**
     * Creates the Grammar Lessons of lesson files that do not exist yet,
     * each at the end of its level in the order of `files`: one whose
     * level already has a lesson of the same title, whatever its case, is
     * skipped, since lessons are edited in the app. With TTS set up, each
     * new lesson then gets its examples' audio and is published; one whose
     * audio fails, or every one without TTS, is left a draft for an
     * Operator to finish in the app. Throws GrammarImportValidationError,
     * with nothing imported, when any file is wrong.
     */
    async importGrammarLessons(files: ContentFile[]): Promise<GrammarImportSummary> {
      const problems: string[] = [];
      const lessons = parseLessonFiles(files, problems);
      if (problems.length > 0) throw new GrammarImportValidationError(problems);

      const now = clock.now();
      const skipped: string[] = [];
      const created = await db.transaction(async (tx) => {
        const existing = new Set(
          (await tx.select({ level: schema.grammarLesson.level, title: schema.grammarLesson.title }).from(schema.grammarLesson)).map(
            ({ level, title }) => lessonKey(level, title),
          ),
        );
        const made: { id: string; name: string }[] = [];
        for (const lesson of lessons) {
          const name = `${lesson.level}/${lesson.title}`;
          if (existing.has(lessonKey(lesson.level, lesson.title))) {
            skipped.push(name);
            continue;
          }
          const details = { title: lesson.title, level: lesson.level };
          const [row] = await tx
            .insert(schema.grammarLesson)
            .values({
              ...details,
              slug: await lessonSlug(tx, details),
              position: await endOfLevel(tx, lesson.level),
              state: "draft",
              source: "operator",
              explanation: lesson.explanation,
              createdAt: now,
            })
            .returning({ id: schema.grammarLesson.id });
          await tx
            .insert(schema.grammarExample)
            .values(lesson.examples.map((example, position) => ({ ...example, lessonId: row.id, position })));
          made.push({ id: row.id, name });
        }
        return made;
      });

      const summary: GrammarImportSummary = { created: created.length, published: 0, drafts: [], skipped };
      for (const { id, name } of created) {
        if (deps.wordAudio) await editing.generateGrammarAudio(id);
        const result = deps.wordAudio ? await editing.publishGrammarLesson(id) : { published: false };
        if (result.published) summary.published++;
        else summary.drafts.push(name);
      }
      return summary;
    },
  };
}
