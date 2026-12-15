import * as schema from "@/db/schema";
import type { CoreDeps } from ".";
import { tidyTitle } from "./content-text";
import type { ContentFile } from "./curated-deck-file";
import {
  checkLine,
  DICTATION_VOICES,
  DictationLineError,
  type DictationLineInput,
  type DictationLineProblem,
  type DictationVoice,
} from "./dictation-lesson";
import { dictationWords } from "./dictation-text";
import { LEVELS, type Level } from "./passage";
import { SONG_COLLECTION_SLUG } from "./song-lesson";

/** Thrown, with nothing imported, when any Dictation Lesson file is wrong. */
export class DictationImportValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Dictation Lesson files have ${problems.length} problem(s)`);
    this.name = "DictationImportValidationError";
  }
}

/** What an import did: how many Dictation Lessons it created, and which it left as they were. */
export type DictationImportSummary = { created: number; skipped: string[] };

/** A Dictation Lesson file, checked: its lines with the audio keys of both accents. */
type LessonFile = {
  source: string;
  collection: string;
  title: string;
  level: Level;
  lines: (DictationLineInput & { audio: { uk: string; us: string } })[];
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/** A key in the audio bucket, such as dictation/truyen-ngan/first-snowfall/01.mp3. */
function isAudioKey(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9][a-z0-9._/-]*\.mp3$/.test(value) && !value.includes("..");
}

function describeLineProblem(problem: DictationLineProblem): string {
  switch (problem.kind) {
    case "blank-phrase":
      return `an accepted spelling "${problem.spelling}" has no phrase`;
    case "phrase-not-in-line":
      return `the accepted spelling's phrase "${problem.phrase}" is not in the line`;
    case "blank-spelling":
      return `the accepted spelling of "${problem.phrase}" is blank`;
    case "blank-part":
      return `the line's ${problem.part} is blank`;
  }
}

/** Checks each Dictation Lesson file, adding what is wrong with it to `problems`. */
function parseLessonFiles(files: ContentFile[], problems: string[]): LessonFile[] {
  const lessons: LessonFile[] = [];
  for (const { source, content } of files) {
    const problem = (path: string, message: string) => problems.push(`${source}: ${path ? `${path}: ` : ""}${message}`);
    if (!isObject(content)) {
      problem("", "must be an object");
      continue;
    }
    const { collection, title, level, lines } = content;
    const before = problems.length;
    if (!isText(collection)) problem("collection", "must be the slug of a Dictation Collection");
    if (!isText(title)) problem("title", "must not be blank");
    if (!LEVELS.includes(level as Level)) problem("level", `must be one of ${LEVELS.join(", ")}`);
    if (!Array.isArray(lines) || lines.length === 0) {
      problem("lines", "must be a list of at least one line");
      continue;
    }

    const checked: LessonFile["lines"] = [];
    lines.forEach((line: unknown, i) => {
      const at = `lines[${i}]`;
      if (!isObject(line)) return problem(at, "must be an object");
      const { speaker, voice, english, vietnamese, audio, acceptedSpellings = [], pronunciations = [] } = line;
      const lineBefore = problems.length;
      for (const [name, value] of Object.entries({ speaker, english, vietnamese })) {
        if (!isText(value)) problem(`${at}.${name}`, "must not be blank");
      }
      if (!DICTATION_VOICES.includes(voice as DictationVoice)) {
        problem(`${at}.voice`, `must be one of ${DICTATION_VOICES.join(", ")}`);
      }
      // One recording for both accents, or one each.
      const keys = isObject(audio) ? audio : { uk: audio, us: audio };
      if (!isAudioKey(keys.uk) || !isAudioKey(keys.us)) {
        problem(`${at}.audio`, 'must be the key of an MP3 in the audio bucket, or { "uk": key, "us": key }');
      }
      const spellingsOk =
        Array.isArray(acceptedSpellings) &&
        acceptedSpellings.every((s) => isObject(s) && typeof s.phrase === "string" && typeof s.spelling === "string");
      if (!spellingsOk) problem(`${at}.acceptedSpellings`, "must be a list of { phrase, spelling }");
      const pronunciationsOk =
        Array.isArray(pronunciations) &&
        pronunciations.every((p) => isObject(p) && isText(p.word) && isText(p.uk) && isText(p.us));
      if (!pronunciationsOk) problem(`${at}.pronunciations`, "must be a list of { word, uk, us }, none blank");
      else if (isText(english)) {
        // A word written by hand that the line does not have is a slip, not something to drop.
        const words = new Set(dictationWords(english));
        for (const { word } of pronunciations as { word: string }[]) {
          const [key, ...more] = dictationWords(word);
          if (!key || more.length > 0 || !words.has(key)) problem(`${at}.pronunciations`, `"${word}" is not a word of the line`);
        }
      }
      if (problems.length > lineBefore) return;

      try {
        const input = checkLine({
          speaker: speaker as string,
          voice: voice as DictationVoice,
          english: english as string,
          vietnamese: vietnamese as string,
          acceptedSpellings: acceptedSpellings as DictationLineInput["acceptedSpellings"],
          pronunciations: pronunciations as DictationLineInput["pronunciations"],
        });
        checked.push({ ...input, audio: { uk: keys.uk as string, us: keys.us as string } });
      } catch (error) {
        if (!(error instanceof DictationLineError)) throw error;
        for (const p of error.problems) problem(at, describeLineProblem(p));
      }
    });
    if (problems.length > before) continue;
    lessons.push({
      source,
      collection: collection as string,
      title: tidyTitle(title as string),
      level: level as Level,
      lines: checked,
    });
  }

  // Two files for one lesson would leave which one counts to chance.
  const seen = new Map<string, string>();
  for (const { source, collection, title } of lessons) {
    const key = `${collection}\n${title.toLowerCase()}`;
    const other = seen.get(key);
    if (other) problems.push(`${source}: title: "${title}" is already used in ${collection} by ${other}`);
    else seen.set(key, source);
  }
  return lessons;
}

/** Bringing Dictation Lessons in from content files, as a script does on deploy. */
export function dictationImport({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * Creates, published, the Dictation Lessons of lesson files that do not
     * exist yet: one whose Dictation Collection already has a lesson of the
     * same title, whatever its case, is skipped, since lessons are edited
     * in the app. Each line's audio is a key in the audio bucket, served
     * from `audioUrl`, the bucket's public address. Throws
     * DictationImportValidationError, with nothing imported, when any file
     * is wrong or names a Collection there is none of.
     */
    async importDictationLessons(files: ContentFile[], audioUrl: string): Promise<DictationImportSummary> {
      const problems: string[] = [];
      const lessons = parseLessonFiles(files, problems);
      const base = audioUrl.replace(/\/+$/, "");
      const now = clock.now();
      const summary: DictationImportSummary = { created: 0, skipped: [] };

      await db.transaction(async (tx) => {
        const collections = new Map(
          (await tx.select({ id: schema.dictationCollection.id, slug: schema.dictationCollection.slug }).from(schema.dictationCollection)).map(
            (c) => [c.slug, c.id],
          ),
        );
        for (const { source, collection } of lessons) {
          if (!collections.has(collection)) problems.push(`${source}: collection: there is no Dictation Collection "${collection}"`);
          else if (collection === SONG_COLLECTION_SLUG) problems.push(`${source}: collection: "${collection}" holds Song Lessons only`);
        }
        if (problems.length > 0) throw new DictationImportValidationError(problems);

        // Lowercased here, not by the database: under its "C" collation lower()
        // leaves "Đ" as it is, so a title starting with it never matched.
        const existing = new Set(
          (
            await tx
              .select({ collectionId: schema.dictationLesson.collectionId, title: schema.dictationLesson.title })
              .from(schema.dictationLesson)
          ).map(({ collectionId, title }) => `${collectionId}\n${title.toLowerCase()}`),
        );

        for (const lesson of lessons) {
          const collectionId = collections.get(lesson.collection)!;
          if (existing.has(`${collectionId}\n${lesson.title.toLowerCase()}`)) {
            summary.skipped.push(`${lesson.collection}/${lesson.title}`);
            continue;
          }
          const [created] = await tx
            .insert(schema.dictationLesson)
            .values({
              collectionId,
              title: lesson.title,
              level: lesson.level,
              state: "published",
              source: "operator",
              createdAt: now,
              publishedAt: now,
            })
            .returning({ id: schema.dictationLesson.id });
          await tx.insert(schema.dictationLine).values(
            lesson.lines.map(({ audio, ...line }, position) => ({
              ...line,
              lessonId: created.id,
              position,
              pronunciations: line.pronunciations ?? [],
              audioUk: `${base}/${audio.uk}`,
              audioUs: `${base}/${audio.us}`,
            })),
          );
          summary.created++;
        }
      });
      return summary;
    },
  };
}
