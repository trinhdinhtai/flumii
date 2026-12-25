import { and, asc, eq, inArray, notExists, sql } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { CoreDeps, Db } from ".";
import { tidyLine, tidyTitle } from "./content-text";
import type { ContentFile } from "./curated-deck-file";
import {
  checkLine,
  DICTATION_DESCRIPTION_MAX_LENGTH,
  DICTATION_VOICES,
  DictationLineError,
  type DictationLineInput,
  type DictationLineProblem,
  type DictationVoice,
} from "./dictation-lesson";
import { dictationWords } from "./dictation-text";
import { grammarHighlightCheck, type GrammarHighlight } from "./grammar-highlight";
import { LEVELS, type Level } from "./passage";
import { SONG_COLLECTION_SLUG } from "./song-lesson";

/** Thrown, with nothing imported, when any Dictation Lesson file is wrong. */
export class DictationImportValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Dictation Lesson files have ${problems.length} problem(s)`);
    this.name = "DictationImportValidationError";
  }
}

/**
 * What an import did: how many Dictation Lessons it created, how many that
 * already exist it gave the description they lacked, how many it gave their
 * file's Grammar Highlights, and which it left as they were. Lessons are
 * named "collection/title".
 */
export type DictationImportSummary = {
  created: number;
  described: number;
  /** How many it gave their file's Grammar Highlights. */
  filled: number;
  /**
   * The lines, by their file's English, whose Grammar Highlights were
   * passed over because their lesson no longer has that English.
   */
  unmatched: { lesson: string; lines: string[] }[];
  skipped: string[];
};

/** A Dictation Lesson file, checked: its lines with the audio keys of both accents and their Grammar Highlights. */
type LessonFile = {
  source: string;
  collection: string;
  title: string;
  description: string | null;
  level: Level;
  lines: (DictationLineInput & { audio: { uk: string; us: string }; grammarHighlights: GrammarHighlight[] })[];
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
    const { collection, title, description = null, level, lines } = content;
    const before = problems.length;
    if (!isText(collection)) problem("collection", "must be the slug of a Dictation Collection");
    if (!isText(title)) problem("title", "must not be blank");
    if (description !== null && (!isText(description) || tidyLine(description).length > DICTATION_DESCRIPTION_MAX_LENGTH)) {
      problem("description", `must be text of at most ${DICTATION_DESCRIPTION_MAX_LENGTH} characters, or left out`);
    }
    if (!LEVELS.includes(level as Level)) problem("level", `must be one of ${LEVELS.join(", ")}`);
    if (!Array.isArray(lines) || lines.length === 0) {
      problem("lines", "must be a list of at least one line");
      continue;
    }

    const checked: LessonFile["lines"] = [];
    const grammar = grammarHighlightCheck(problem);
    lines.forEach((line: unknown, i) => {
      const at = `lines[${i}]`;
      if (!isObject(line)) return problem(at, "must be an object");
      const { speaker, voice, english, vietnamese, audio, acceptedSpellings = [], pronunciations = [], grammarHighlights = [] } =
        line;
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
      const highlights = isText(english) ? grammar.checkLine(`${at}.grammarHighlights`, english, grammarHighlights) : [];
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
        checked.push({ ...input, audio: { uk: keys.uk as string, us: keys.us as string }, grammarHighlights: highlights });
      } catch (error) {
        if (!(error instanceof DictationLineError)) throw error;
        for (const p of error.problems) problem(at, describeLineProblem(p));
      }
    });
    grammar.checkLesson("lines");
    if (problems.length > before) continue;
    lessons.push({
      source,
      collection: collection as string,
      title: tidyTitle(title as string),
      description: description === null ? null : tidyLine(description as string),
      level: level as Level,
      lines: checked,
    });
  }

  // Two files for one lesson would leave which one counts to chance.
  const seen = new Map<string, string>();
  for (const { source, collection, title } of lessons) {
    const key = lessonKey(collection, title);
    const other = seen.get(key);
    if (other) problems.push(`${source}: title: "${title}" is already used in ${collection} by ${other}`);
    else seen.set(key, source);
  }
  return lessons;
}

/** How an import matches a file to a lesson: by Collection, and title whatever its case. */
function lessonKey(collection: string, title: string): string {
  return `${collection}\n${title.toLowerCase()}`;
}

type FileLines = LessonFile["lines"];

function hasGrammar(lines: FileLines): boolean {
  return lines.some((line) => line.grammarHighlights.length > 0);
}

/**
 * For each of a file's `lines`, the id of the line of its lesson saying the
 * same, of `rows` in order, each used once; undefined when there is none.
 * Of lines saying the same, the one in the same place comes first, so that
 * changing one of them leaves the others matched; the rest go in order.
 */
function matchLines(lines: FileLines, rows: { id: string; position: number; english: string }[]) {
  const left = new Map(rows.map((row) => [row.position, row]));
  const matched = lines.map(({ english }, position) => {
    const row = left.get(position);
    if (row?.english !== english) return undefined;
    left.delete(position);
    return row.id;
  });
  return lines.map(({ english }, i) => {
    if (matched[i]) return matched[i];
    const row = [...left.values()].find((other) => other.english === english);
    if (row) left.delete(row.position);
    return row?.id;
  });
}

/** The most lines given their Grammar Highlights in one statement. */
const FILL_BATCH = 500;

/**
 * Gives each existing lesson of `lessons` the Grammar Highlights of its
 * file, on the lines that still have the file's English, unless it was
 * filled before or has some already, which an Operator gave it. A lesson
 * no line of which matches is not filled, so a later run can. Returns the
 * ids of those it filled, and the lines it passed over by lesson id.
 */
async function fillGrammarHighlights(tx: Db, lessons: { id: string; lines: FileLines }[]) {
  const filled = new Set<string>();
  const unmatched = new Map<string, string[]>();
  const files = new Map(lessons.filter(({ lines }) => hasGrammar(lines)).map(({ id, lines }) => [id, lines]));
  if (files.size === 0) return { filled, unmatched };

  // Locked against Operators, not Learners: changing the lines of a draft
  // locks its lesson, while a published line is changed on its own.
  const unfilled = await tx
    .select({ id: schema.dictationLesson.id })
    .from(schema.dictationLesson)
    .where(
      and(
        inArray(schema.dictationLesson.id, [...files.keys()]),
        eq(schema.dictationLesson.grammarFilled, false),
        notExists(
          tx
            .select({ id: schema.dictationLine.id })
            .from(schema.dictationLine)
            .where(
              and(
                eq(schema.dictationLine.lessonId, schema.dictationLesson.id),
                sql`${schema.dictationLine.grammarHighlights} <> '[]'::jsonb`,
              ),
            ),
        ),
      ),
    )
    .for("no key update");
  if (unfilled.length === 0) return { filled, unmatched };
  const rows = await tx
    .select({
      id: schema.dictationLine.id,
      lessonId: schema.dictationLine.lessonId,
      position: schema.dictationLine.position,
      english: schema.dictationLine.english,
    })
    .from(schema.dictationLine)
    .where(inArray(schema.dictationLine.lessonId, unfilled.map(({ id }) => id)))
    .orderBy(asc(schema.dictationLine.lessonId), asc(schema.dictationLine.position))
    .for("no key update");
  const rowsOf = Map.groupBy(rows, ({ lessonId }) => lessonId);

  const given: { id: string; highlights: GrammarHighlight[] }[] = [];
  for (const { id: lessonId } of unfilled) {
    const lines = files.get(lessonId)!;
    const ids = matchLines(lines, rowsOf.get(lessonId) ?? []);
    const passedOver: string[] = [];
    lines.forEach(({ english, grammarHighlights }, i) => {
      if (grammarHighlights.length === 0) return;
      const id = ids[i];
      if (id === undefined) return passedOver.push(english);
      given.push({ id, highlights: grammarHighlights });
      filled.add(lessonId);
    });
    if (passedOver.length > 0) unmatched.set(lessonId, passedOver);
  }
  // In a few statements: thousands of lines one by one take minutes over a network.
  for (let from = 0; from < given.length; from += FILL_BATCH) {
    const batch = JSON.stringify(given.slice(from, from + FILL_BATCH));
    await tx.execute(sql`
      update ${schema.dictationLine} set grammar_highlights = given.highlights
      from jsonb_to_recordset(${batch}::jsonb) as given(id uuid, highlights jsonb)
      where ${schema.dictationLine.id} = given.id`);
  }
  if (filled.size > 0) {
    await tx
      .update(schema.dictationLesson)
      .set({ grammarFilled: true })
      .where(inArray(schema.dictationLesson.id, [...filled]));
  }
  return { filled, unmatched };
}

/** Bringing Dictation Lessons in from content files, as a script does on deploy. */
export function dictationImport({ db, clock }: Pick<CoreDeps, "db" | "clock">) {
  return {
    /**
     * The files whose lesson does not exist yet, which an import would
     * create; one that names no lesson clearly is kept, for the import to
     * refuse. Reads only: a script checks just these files' audio first,
     * since the import never reads the audio of a lesson it skips.
     */
    async dictationLessonFilesToCreate(files: ContentFile[]): Promise<ContentFile[]> {
      const existing = new Set(
        (
          await db
            .select({ collection: schema.dictationCollection.slug, title: schema.dictationLesson.title })
            .from(schema.dictationLesson)
            .innerJoin(schema.dictationCollection, eq(schema.dictationCollection.id, schema.dictationLesson.collectionId))
        ).map(({ collection, title }) => lessonKey(collection, title)),
      );
      return files.filter(({ content }) => {
        if (!isObject(content) || !isText(content.collection) || !isText(content.title)) return true;
        return !existing.has(lessonKey(content.collection, tidyTitle(content.title)));
      });
    },


    /**
     * Creates, published, the Dictation Lessons of lesson files that do not
     * exist yet: one whose Dictation Collection already has a lesson of the
     * same title, whatever its case, is skipped, since lessons are edited
     * in the app, except that one with no description is given the file's,
     * and one never given Grammar Highlights is given the file's, once, on
     * the lines whose English is still the file's. Each line's audio is a
     * key in the audio bucket, served from `audioUrl`, the bucket's public
     * address. Throws
     * DictationImportValidationError, with nothing imported, when any file
     * is wrong or names a Collection there is none of.
     */
    async importDictationLessons(files: ContentFile[], audioUrl: string): Promise<DictationImportSummary> {
      const problems: string[] = [];
      const lessons = parseLessonFiles(files, problems);
      const base = audioUrl.replace(/\/+$/, "");
      const now = clock.now();
      const summary: DictationImportSummary = { created: 0, described: 0, filled: 0, unmatched: [], skipped: [] };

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
        const existing = new Map(
          (
            await tx
              .select({
                id: schema.dictationLesson.id,
                collectionId: schema.dictationLesson.collectionId,
                title: schema.dictationLesson.title,
                description: schema.dictationLesson.description,
              })
              .from(schema.dictationLesson)
          ).map((lesson) => [lessonKey(lesson.collectionId, lesson.title), lesson] as const),
        );

        /** The lessons already there, with their files. */
        const kept: { id: string; name: string; lines: FileLines; described: boolean }[] = [];
        for (const lesson of lessons) {
          const collectionId = collections.get(lesson.collection)!;
          const old = existing.get(lessonKey(collectionId, lesson.title));
          if (old) {
            const described = old.description === null && lesson.description !== null;
            if (described) {
              await tx
                .update(schema.dictationLesson)
                .set({ description: lesson.description })
                .where(eq(schema.dictationLesson.id, old.id));
              summary.described++;
            }
            kept.push({ id: old.id, name: `${lesson.collection}/${lesson.title}`, lines: lesson.lines, described });
            continue;
          }
          const [created] = await tx
            .insert(schema.dictationLesson)
            .values({
              collectionId,
              title: lesson.title,
              description: lesson.description,
              level: lesson.level,
              state: "published",
              source: "operator",
              grammarFilled: hasGrammar(lesson.lines),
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

        const { filled, unmatched } = await fillGrammarHighlights(tx, kept);
        summary.filled = filled.size;
        for (const { id, name, described } of kept) {
          const lines = unmatched.get(id);
          if (lines) summary.unmatched.push({ lesson: name, lines });
          if (!described && !filled.has(id)) summary.skipped.push(name);
        }
      });
      return summary;
    },
  };
}
