import { asc, count, desc, eq, gt, lt, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { freeSlug, tidyTitle } from "./content-text";
import { isUniqueViolation } from "./db-errors";
import { SONG_COLLECTION_SLUG, SongCollectionError } from "./song-lesson";

export type DictationCollection = {
  id: string;
  slug: string;
  name: string;
  /** Its Dictation Lessons, whatever their state. */
  lessonCount: number;
};

/** Thrown when a Dictation Collection's name is already used by another one. */
export class DuplicateDictationCollectionError extends Error {
  constructor(name: string) {
    super(`A Dictation Collection named "${name}" already exists`);
    this.name = "DuplicateDictationCollectionError";
  }
}

/** Thrown when a Dictation Collection to delete still has Dictation Lessons. */
export class DictationCollectionHasLessonsError extends Error {
  constructor(public readonly lessonCount: number) {
    super(`The Dictation Collection still has ${lessonCount} Dictation Lessons`);
    this.name = "DictationCollectionHasLessonsError";
  }
}

const NAME_CONSTRAINT = "dictation_collection_name_unique";

async function selectCollections(db: Db, slug?: string): Promise<DictationCollection[]> {
  return db
    .select({
      id: schema.dictationCollection.id,
      slug: schema.dictationCollection.slug,
      name: schema.dictationCollection.name,
      lessonCount: count(schema.dictationLesson.id),
    })
    .from(schema.dictationCollection)
    .leftJoin(
      schema.dictationLesson,
      eq(schema.dictationLesson.collectionId, schema.dictationCollection.id),
    )
    .where(slug === undefined ? undefined : eq(schema.dictationCollection.slug, slug))
    .groupBy(schema.dictationCollection.id)
    .orderBy(asc(schema.dictationCollection.position), asc(schema.dictationCollection.createdAt));
}

/** Dictation Collection actions only an Operator may take. Reached through asOperator. */
export function dictationCollectionEditing({ db, clock }: CoreDeps) {
  return {
    /** Every Dictation Collection, in the Operator's order. */
    listDictationCollections: () => selectCollections(db),

    /** The Dictation Collection `slug`, or null when there is none. */
    async getDictationCollection(slug: string): Promise<DictationCollection | null> {
      const [found] = await selectCollections(db, slug);
      return found ?? null;
    },

    /**
     * Adds a Dictation Collection at the end of the list. Its name is tidied
     * as a title; its slug is made from it. Throws BlankTitleError for a
     * blank name and DuplicateDictationCollectionError when another
     * Collection has it, whatever its case.
     */
    async createDictationCollection(rawName: string): Promise<DictationCollection> {
      const name = tidyTitle(rawName);
      const slug = await freeSlug(
        db,
        schema.dictationCollection,
        schema.dictationCollection.slug,
        name,
        "bo-bai-nghe",
      );
      try {
        await db.insert(schema.dictationCollection).values({
          slug,
          name,
          position: sql`(select coalesce(max(${schema.dictationCollection.position}) + 1, 0) from ${schema.dictationCollection})`,
          createdAt: clock.now(),
        });
      } catch (error) {
        if (isUniqueViolation(error, NAME_CONSTRAINT)) {
          throw new DuplicateDictationCollectionError(name);
        }
        throw error;
      }
      const [created] = await selectCollections(db, slug);
      return created;
    },

    /**
     * Renames the Dictation Collection `id`; its slug stays. Throws as
     * createDictationCollection does.
     */
    async renameDictationCollection(id: string, rawName: string): Promise<void> {
      const name = tidyTitle(rawName);
      try {
        const renamed = await db
          .update(schema.dictationCollection)
          .set({ name })
          .where(eq(schema.dictationCollection.id, id))
          .returning({ id: schema.dictationCollection.id });
        if (renamed.length === 0) throw new Error(`No Dictation Collection "${id}"`);
      } catch (error) {
        if (isUniqueViolation(error, NAME_CONSTRAINT)) {
          throw new DuplicateDictationCollectionError(name);
        }
        throw error;
      }
    },

    /**
     * Swaps the Dictation Collection `id` with the one before (`up`) or
     * after it (`down`). Nothing happens at either end of the list.
     */
    async moveDictationCollection(id: string, direction: "up" | "down"): Promise<void> {
      await db.transaction(async (tx) => {
        // Locks the list so two moves at once cannot give two Collections one place.
        const rows = await tx
          .select({ id: schema.dictationCollection.id, position: schema.dictationCollection.position })
          .from(schema.dictationCollection)
          .for("update");
        const moving = rows.find((row) => row.id === id);
        if (!moving) throw new Error(`No Dictation Collection "${id}"`);

        const [neighbour] = await tx
          .select({ id: schema.dictationCollection.id, position: schema.dictationCollection.position })
          .from(schema.dictationCollection)
          .where(
            direction === "up"
              ? lt(schema.dictationCollection.position, moving.position)
              : gt(schema.dictationCollection.position, moving.position),
          )
          .orderBy(
            direction === "up"
              ? desc(schema.dictationCollection.position)
              : asc(schema.dictationCollection.position),
          )
          .limit(1);
        if (!neighbour) return;

        await tx
          .update(schema.dictationCollection)
          .set({ position: neighbour.position })
          .where(eq(schema.dictationCollection.id, moving.id));
        await tx
          .update(schema.dictationCollection)
          .set({ position: moving.position })
          .where(eq(schema.dictationCollection.id, neighbour.id));
      });
    },

    /**
     * Deletes the Dictation Collection `id`. Throws
     * DictationCollectionHasLessonsError while it has any Dictation Lesson,
     * so no Lesson loses its place, and SongCollectionError for Học qua bài
     * hát, the only Collection Song Lessons are made in.
     */
    async deleteDictationCollection(id: string): Promise<void> {
      await db.transaction(async (tx) => {
        const [collection] = await tx
          .select({ slug: schema.dictationCollection.slug })
          .from(schema.dictationCollection)
          .where(eq(schema.dictationCollection.id, id));
        if (collection?.slug === SONG_COLLECTION_SLUG) throw new SongCollectionError();
        const [{ lessons }] = await tx
          .select({ lessons: count() })
          .from(schema.dictationLesson)
          .where(eq(schema.dictationLesson.collectionId, id));
        if (lessons > 0) throw new DictationCollectionHasLessonsError(lessons);
        await tx
          .delete(schema.dictationCollection)
          .where(eq(schema.dictationCollection.id, id));
      });
    },
  };
}
