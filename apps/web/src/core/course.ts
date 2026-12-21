import { and, asc, count, eq, type SQL } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps } from ".";
import { freeSlug, tidyTitle } from "./content-text";

/**
 * The level scales a Course can use, with the labels its Curated Decks may
 * carry, from easiest: CEFR, IELTS bands and TOEIC (Listening & Reading)
 * score ranges. Both run A1 to C1. The IELTS bands from B1 up are the
 * ones Cambridge maps to CEFR; IELTS does not test below B1, so A1 and A2
 * take the bands under 4.0. The TOEIC ranges start at the minimum total
 * ETS maps to each CEFR level.
 */
export const LEVEL_SCALES = {
  cefr: ["A1", "A2", "B1", "B2", "C1", "C2"],
  ielts: ["1.0-2.5", "3.0-3.5", "4.0-5.0", "5.5-6.5", "7.0-8.0"],
  toeic: ["120-224", "225-549", "550-784", "785-944", "945-990"],
} as const;

export type LevelScale = keyof typeof LEVEL_SCALES;

export type CefrLevel = (typeof LEVEL_SCALES.cefr)[number];

/**
 * The CEFR level of `level` on `scale`, whose levels run from A1 in the same
 * order, or null for one that is not on it.
 */
export function cefrLevel(scale: LevelScale, level: string): CefrLevel | null {
  return LEVEL_SCALES.cefr[(LEVEL_SCALES[scale] as readonly string[]).indexOf(level)] ?? null;
}

export type Course = {
  slug: string;
  title: string;
  levelScale: LevelScale;
  /** The level labels of the Course's scale, from easiest. */
  levels: readonly string[];
};

/** Courses matching `where`, in the order they were created. */
async function selectCourses({ db }: CoreDeps, where?: SQL): Promise<Course[]> {
  const rows = await db
    .select({
      slug: schema.course.slug,
      title: schema.course.title,
      levelScale: schema.course.levelScale,
    })
    .from(schema.course)
    .where(where)
    .orderBy(asc(schema.course.seq));
  return rows.map((c) => ({ ...c, levels: LEVEL_SCALES[c.levelScale] }));
}

export function courses(deps: CoreDeps) {
  return {
    /** Every Course, in the order they were created. */
    listCourses: () => selectCourses(deps),

    /** The Course `slug`, or null when there is none. */
    async getCourse(slug: string): Promise<Course | null> {
      const [course] = await selectCourses(deps, eq(schema.course.slug, slug));
      return course ?? null;
    },
  };
}

/** What an Operator writes for a Course. */
export type CourseInput = { title: string; levelScale: LevelScale };

/**
 * Thrown when a Course's level scale would change while it has Curated
 * Decks, whose levels are labels on the old scale.
 */
export class CourseHasDecksError extends Error {
  constructor(slug: string) {
    super(`Course "${slug}" has Curated Decks, so its level scale stays`);
    this.name = "CourseHasDecksError";
  }
}

function checkLevelScale(levelScale: string): asserts levelScale is LevelScale {
  if (!(levelScale in LEVEL_SCALES)) {
    throw new Error(`No level scale "${levelScale}"`);
  }
}

/** Course actions only an Operator may take. Reached through asOperator. */
export function courseEditing(deps: CoreDeps) {
  const { db, clock } = deps;
  const { getCourse } = courses(deps);
  return {
    /**
     * Creates a Course. Its slug is made from the title and stays the same
     * when the title changes, so links to it keep working. Throws
     * BlankTitleError for a blank title.
     */
    async createCourse(input: CourseInput): Promise<Course> {
      const title = tidyTitle(input.title);
      checkLevelScale(input.levelScale);
      const slug = await freeSlug(
        db,
        schema.course,
        schema.course.slug,
        title,
        "khoa-hoc",
      );
      await db.insert(schema.course).values({
        slug,
        title,
        levelScale: input.levelScale,
        createdAt: clock.now(),
      });
      return (await getCourse(slug))!;
    },

    /**
     * Changes the title and level scale of the Course `slug`. Throws
     * BlankTitleError for a blank title, and CourseHasDecksError when the
     * scale changes while the Course has Curated Decks.
     */
    async editCourse(slug: string, input: CourseInput): Promise<Course> {
      const title = tidyTitle(input.title);
      checkLevelScale(input.levelScale);
      await db.transaction(async (tx) => {
        const [course] = await tx
          .select({ id: schema.course.id, levelScale: schema.course.levelScale })
          .from(schema.course)
          .where(eq(schema.course.slug, slug));
        if (!course) throw new Error(`No Course "${slug}"`);

        if (course.levelScale !== input.levelScale) {
          const [{ decks }] = await tx
            .select({ decks: count() })
            .from(schema.deck)
            .where(
              and(
                eq(schema.deck.kind, "curated"),
                eq(schema.deck.courseId, course.id),
              ),
            );
          if (decks > 0) throw new CourseHasDecksError(slug);
        }

        await tx
          .update(schema.course)
          .set({ title, levelScale: input.levelScale })
          .where(eq(schema.course.id, course.id));
      });
      return (await getCourse(slug))!;
    },
  };
}
