import { and, arrayOverlaps, asc, count, eq } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import type { LessonTeaching } from "./grammar-highlight";
import type { GrammarLevel } from "./grammar-lesson";
import { NOT_STARTED, readGrammarStandings, type GrammarStanding } from "./grammar-run";
import { boldRuns, lessonFormula, lessonSummary, type ExamplePart } from "./grammar-text";

/** A published Grammar Lesson as the path lists it to anyone, a Visitor included. */
export type GrammarLessonListed = {
  slug: string;
  title: string;
  /** The first sentence of its explanation, as plain text. */
  summary: string;
  /** The first line of its explanation's first formula, the pattern it teaches; null when it has none. */
  formula: ExamplePart[] | null;
};

/** A published Grammar Lesson as the path lists it to a Learner, with how they stand with it. */
export type GrammarLessonInPath = GrammarLessonListed & GrammarStanding;

/** The published Grammar Lessons of one level, in the order an Operator set. */
export type GrammarPathLevel<Lesson = GrammarLessonInPath> = { level: GrammarLevel; lessons: Lesson[] };

/** An example sentence as a Learner reads and hears it. */
export type GrammarExampleToStudy = {
  parts: ExamplePart[];
  vietnamese: string;
  audioUk: string | null;
  audioUs: string | null;
};

/** A published Grammar Lesson as a Learner reads it. */
export type GrammarLessonToStudy = {
  slug: string;
  title: string;
  level: GrammarLevel;
  explanation: string;
  examples: GrammarExampleToStudy[];
  /** How many Grammar Exercises its bank has, for Grammar Runs to draw from. */
  exerciseCount: number;
};

const published = eq(schema.grammarLesson.state, "published");

/**
 * The published Grammar Lesson to learn each of `points` from,
 * for a Dictation Lesson at `level`: the highest that is not above it, or the lowest
 * when every one is. Of two at one level, the first in the Operator's
 * order. A Grammar Point that no published lesson teaches is not in it.
 */
export async function readLessonsTeaching(
  db: Db,
  points: string[],
  level: GrammarLevel,
): Promise<Map<string, LessonTeaching>> {
  const teaching = new Map<string, LessonTeaching>();
  if (points.length === 0) return teaching;
  const lessons = await db
    .select({
      slug: schema.grammarLesson.slug,
      level: schema.grammarLesson.level,
      points: schema.grammarLesson.points,
      exerciseCount: count(schema.grammarExercise.id),
    })
    .from(schema.grammarLesson)
    .leftJoin(schema.grammarExercise, eq(schema.grammarExercise.lessonId, schema.grammarLesson.id))
    .where(and(published, arrayOverlaps(schema.grammarLesson.points, points)))
    .groupBy(schema.grammarLesson.id)
    .orderBy(asc(schema.grammarLesson.level), asc(schema.grammarLesson.position));
  for (const point of points) {
    const own = lessons.filter((lesson) => lesson.points.includes(point));
    // Levels sort as their names do, "A1" to "C2".
    const bestLevel = own.findLast((lesson) => lesson.level <= level)?.level ?? own.at(0)?.level;
    const best = own.find((lesson) => lesson.level === bestLevel);
    if (best) teaching.set(point, { slug: best.slug, hasExercises: best.exerciseCount > 0 });
  }
  return teaching;
}

/**
 * The levels that have published Grammar Lessons, easiest first, each with
 * its lessons in the Operator's order, and `more(id)` added to each.
 */
async function readPath<More extends object>(
  db: Db,
  more: (id: string) => More,
): Promise<GrammarPathLevel<GrammarLessonListed & More>[]> {
  const rows = await db
    .select({
      id: schema.grammarLesson.id,
      slug: schema.grammarLesson.slug,
      title: schema.grammarLesson.title,
      level: schema.grammarLesson.level,
      explanation: schema.grammarLesson.explanation,
    })
    .from(schema.grammarLesson)
    .where(published)
    .orderBy(asc(schema.grammarLesson.level), asc(schema.grammarLesson.position));
  const path: GrammarPathLevel<GrammarLessonListed & More>[] = [];
  for (const { id, level, explanation, ...lesson } of rows) {
    if (path.at(-1)?.level !== level) path.push({ level, lessons: [] });
    path.at(-1)!.lessons.push({
      ...lesson,
      summary: lessonSummary(explanation),
      formula: lessonFormula(explanation),
      ...more(id),
    });
  }
  return path;
}

/** Grammar for Learners and Visitors: only published Grammar Lessons. */
export function grammar({ db }: Pick<CoreDeps, "db">) {
  return {
    /**
     * The levels that have published Grammar Lessons, easiest first, each
     * with its lessons in order and how the Learner stands with each.
     */
    async grammarPath(learnerId: string): Promise<GrammarPathLevel[]> {
      const standings = await readGrammarStandings(db, learnerId);
      return readPath(db, (id) => standings.get(id) ?? NOT_STARTED);
    },

    /** The same path for a Visitor, who has no standing with any lesson (ADR 0019). */
    async grammarPathForVisitors(): Promise<GrammarPathLevel<GrammarLessonListed>[]> {
      return readPath(db, () => ({}));
    },

    /** The published Grammar Lesson `slug`, or null when there is none. */
    async grammarLesson(slug: string): Promise<GrammarLessonToStudy | null> {
      const [lesson] = await db
        .select({
          id: schema.grammarLesson.id,
          slug: schema.grammarLesson.slug,
          title: schema.grammarLesson.title,
          level: schema.grammarLesson.level,
          explanation: schema.grammarLesson.explanation,
        })
        .from(schema.grammarLesson)
        .where(and(eq(schema.grammarLesson.slug, slug), published));
      if (!lesson) return null;
      const examples = await db
        .select({
          english: schema.grammarExample.english,
          vietnamese: schema.grammarExample.vietnamese,
          audioUk: schema.grammarExample.audioUk,
          audioUs: schema.grammarExample.audioUs,
        })
        .from(schema.grammarExample)
        .where(eq(schema.grammarExample.lessonId, lesson.id))
        .orderBy(asc(schema.grammarExample.position));
      const [{ exerciseCount }] = await db
        .select({ exerciseCount: count() })
        .from(schema.grammarExercise)
        .where(eq(schema.grammarExercise.lessonId, lesson.id));
      const { slug: found, title, level, explanation } = lesson;
      return {
        slug: found,
        title,
        level,
        explanation,
        examples: examples.map(({ english, ...example }) => ({
          parts: boldRuns(english),
          ...example,
        })),
        exerciseCount,
      };
    },
  };
}
