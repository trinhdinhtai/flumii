import path from "node:path";

/** The root of the workspace, where content/ and .dictation-work/ are. */
export const ROOT = path.resolve(import.meta.dirname, "../../..");

/** A lesson being brought in: its Dictation Collection's slug and its own, as "ielts/cam21-test-1-part-1". */
export type LessonRef = { collection: string; slug: string };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The collection and slug in "<collection>/<slug>"; both must be lower-case, unaccented slugs. */
export function lessonRefFrom(text: string): LessonRef {
  const [collection, slug, ...rest] = text.split("/");
  if (!collection || !slug || rest.length > 0 || !SLUG.test(collection) || !SLUG.test(slug)) {
    throw new Error(`"${text}" is not <collection>/<slug>, as ielts/cam21-test-1-part-1`);
  }
  return { collection, slug };
}

/** Where the files of a lesson being brought in are kept. */
export function workDir({ collection, slug }: LessonRef): string {
  return path.join(ROOT, ".dictation-work", collection, slug);
}

/** The Dictation Lesson file a lesson becomes. */
export function lessonFile({ collection, slug }: LessonRef): string {
  return path.join(ROOT, "content", "dictation", collection, `${slug}.json`);
}

/** The key of a line's audio in the R2 bucket. */
export function audioKey({ collection, slug }: LessonRef, fileName: string): string {
  return `dictation/${collection}/${slug}/${fileName}`;
}
