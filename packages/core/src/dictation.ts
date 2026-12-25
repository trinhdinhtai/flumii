import { and, asc, count, eq, inArray, type SQL } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { Accent, CoreDeps, Db } from ".";
import type { AcceptedSpelling } from "./dictation-lesson";
import { readLessonLengths } from "./audio-length";
import { readLineNotes } from "./dictation-note";
import { foldName } from "./folded-name";
import { readLessonsTeaching } from "./grammar";
import { highlightsToStudy, type GrammarHighlightToStudy } from "./grammar-highlight";
import {
  readProgress,
  readRunCounts,
  readStandings,
  repeatedLinesOf,
  type DictationProgress,
  type DictationStanding,
} from "./dictation-run";
import type { Level } from "./passage";

/** A Dictation Collection as a Learner picks one. */
export type DictationCollectionToStudy = {
  slug: string;
  name: string;
  /** Its published Dictation Lessons. */
  lessonCount: number;
  /** How many of them the Learner has completed at least once. */
  completedCount: number;
};

/**
 * Where a Learner is with a Dictation Lesson: no line saved yet, a Dictation
 * Run under way (even after completing it before), or every run completed.
 */
export const DICTATION_LESSON_STATUSES = ["not-started", "in-progress", "completed"] as const;
export type DictationLessonStatus = (typeof DICTATION_LESSON_STATUSES)[number];

/** Which lessons of a Collection to list; every one when empty. */
export type DictationLessonFilter = {
  /** Words in the title, or a Song Lesson's singer, in any order, whatever their case and accents. */
  search?: string;
  level?: Level;
  status?: DictationLessonStatus;
};

export type DictationLessonToStudy = {
  id: string;
  title: string;
  /** Who sings a Song Lesson; null for every other Dictation Lesson. */
  artist: string | null;
  /** What it is about, in a short sentence; null when not written. */
  description: string | null;
  level: Level;
  /** How many lines the Learner types: a Song Lesson's repeated lines are not counted. */
  lineCount: number;
  status: DictationLessonStatus;
  /** How much of the run under way is done, rounded down; 100 once completed. */
  percent: number;
  /** How many Dictation Runs of it the Learner has completed. */
  completions: number;
  /** How many Dictation Runs of it every Learner together has begun, completed or not. */
  runCount: number;
  /** How long its lines play in the Learner's accent, in milliseconds; null when not known, as for a Song Lesson. */
  lengthMs: number | null;
};

/** A Dictation Lesson the Learner has a run under way in. */
export type UnfinishedDictationLesson = {
  id: string;
  title: string;
  level: Level;
  collection: { slug: string; name: string };
  percent: number;
};

/** How a word of a Dictation Line is said in one accent. */
export type SaidWord = { ipa: string; audio: string | null };

/**
 * The part of a Song Lesson's video a line is heard in, in milliseconds from
 * its start: up to the start of the next line, or, for the last line, to
 * the end of the video (`endMs` null).
 */
export type SongLineToHear = { startMs: number; endMs: number | null };

/** A Dictation Line to hear and type. */
export type DictationLineToStudy = {
  position: number;
  /** Who says the line. */
  speaker: string;
  english: string;
  vietnamese: string;
  acceptedSpellings: AcceptedSpelling[];
  /**
   * How words of the line are said in each accent: in IPA, and the URL of
   * the word said on its own, null until made. Keyed by the word as
   * Dictation compares words; those not known are not here.
   */
  pronunciations: Record<string, Record<Accent, SaidWord>>;
  /** The URL of the line said in the Learner's accent; null for a line of a Song Lesson, which has none. */
  audio: string | null;
  /** The part of the video a line of a Song Lesson is heard in; null for every other line. */
  clip: SongLineToHear | null;
  /** Its Grammar Highlights, to show once the line is done; none for a line of a Song Lesson. */
  grammar: GrammarHighlightToStudy[];
  /** The Learner's Line Note on it; empty when they have none. */
  note: string;
};

export type OpenedDictationLesson = {
  id: string;
  /** The accent the Learner chose, which `audio` of each line is in. */
  accent: Accent;
  title: string;
  /** Where a Song Lesson is heard from, and who sings it; null for every other Dictation Lesson. */
  song: { youtubeVideoId: string; artist: string } | null;
  level: Level;
  collection: { slug: string; name: string };
  lines: DictationLineToStudy[];
  progress: DictationProgress;
  /** The published lesson after it in its Collection, or null for the last. */
  nextLessonId: string | null;
};

/** A Collection's lessons as Learners go through them: easiest level first, then oldest first. */
const LESSON_ORDER = [
  asc(schema.dictationLesson.level),
  asc(schema.dictationLesson.createdAt),
  asc(schema.dictationLesson.id),
];

/** Dictation as a Learner meets it: only published Dictation Lessons exist here. */
export function dictations({ db }: Pick<CoreDeps, "db">) {
  return {
    /**
     * Every Dictation Collection in the Operators' order, empty ones too,
     * with how many of its lessons the Learner has completed.
     */
    async dictationCollections(learnerId: string): Promise<DictationCollectionToStudy[]> {
      const [collections, lessons, standings] = await Promise.all([
        db
          .select({
            id: schema.dictationCollection.id,
            slug: schema.dictationCollection.slug,
            name: schema.dictationCollection.name,
          })
          .from(schema.dictationCollection)
          .orderBy(asc(schema.dictationCollection.position), asc(schema.dictationCollection.createdAt)),
        db
          .select({ id: schema.dictationLesson.id, collectionId: schema.dictationLesson.collectionId })
          .from(schema.dictationLesson)
          .where(eq(schema.dictationLesson.state, "published")),
        readStandings(db, learnerId),
      ]);
      return collections.map(({ id, slug, name }) => {
        const own = lessons.filter(({ collectionId }) => collectionId === id);
        return {
          slug,
          name,
          lessonCount: own.length,
          completedCount: own.filter((lesson) => (standings.get(lesson.id)?.completions ?? 0) > 0).length,
        };
      });
    },

    /** The Dictation Collection `slug`, or null when there is none. */
    async dictationCollection(slug: string): Promise<{ slug: string; name: string } | null> {
      const [collection] = await db
        .select({ slug: schema.dictationCollection.slug, name: schema.dictationCollection.name })
        .from(schema.dictationCollection)
        .where(eq(schema.dictationCollection.slug, slug));
      return collection ?? null;
    },

    /**
     * The published lessons of the Dictation Collection `slug` that match
     * `filter`, easiest level first, then oldest first, with where the
     * Learner is in each; null when there is no such Collection.
     */
    async dictationLessons(
      learnerId: string,
      slug: string,
      { search = "", level, status }: DictationLessonFilter = {},
    ): Promise<DictationLessonToStudy[] | null> {
      const [collection] = await db
        .select({ id: schema.dictationCollection.id })
        .from(schema.dictationCollection)
        .where(eq(schema.dictationCollection.slug, slug));
      if (!collection) return null;

      const [lessons, standings, runCounts, lengths] = await Promise.all([
        publishedLessons(db, eq(schema.dictationLesson.collectionId, collection.id)),
        readStandings(db, learnerId),
        readRunCounts(db, collection.id),
        readLessonLengths(db, learnerId, collection.id),
      ]);
      const words = foldName(search).split(/\s+/).filter(Boolean);
      return lessons
        .map(({ id, title, artist, description, level, lineCount }) => ({
          id,
          title,
          artist,
          description,
          level,
          lineCount,
          ...standingOf(lineCount, standings.get(id)),
          runCount: runCounts.get(id) ?? 0,
          lengthMs: lengths.get(id) ?? null,
        }))
        .filter(
          (lesson) =>
            words.every((word) => foldName(`${lesson.title} ${lesson.artist ?? ""}`).includes(word)) &&
            (!level || lesson.level === level) &&
            (!status || lesson.status === status),
        );
    },

    /** The published lessons the Learner has a run under way in, the one last worked on first. */
    async unfinishedDictationLessons(learnerId: string): Promise<UnfinishedDictationLesson[]> {
      const standings = await readStandings(db, learnerId);
      const underWay = [...standings].filter(([, { underWay }]) => underWay);
      if (underWay.length === 0) return [];
      const lessons = await publishedLessons(
        db,
        inArray(
          schema.dictationLesson.id,
          underWay.map(([id]) => id),
        ),
      );
      const lastAt = (id: string) => standings.get(id)!.underWay!.lastAt.getTime();
      return lessons
        .toSorted((a, b) => lastAt(b.id) - lastAt(a.id))
        .map(({ id, title, level, collection, lineCount }) => ({
          id,
          title,
          level,
          collection,
          percent: standingOf(lineCount, standings.get(id)).percent,
        }));
    },

    /**
     * The Dictation Lesson `lessonId` with its lines in order, said in the
     * Learner's accent, and where the Learner is in it, or null unless it is
     * published.
     */
    async openDictationLesson(learnerId: string, lessonId: string): Promise<OpenedDictationLesson | null> {
      const [lesson] = await db
        .select({
          id: schema.dictationLesson.id,
          title: schema.dictationLesson.title,
          level: schema.dictationLesson.level,
          collection: {
            slug: schema.dictationCollection.slug,
            name: schema.dictationCollection.name,
          },
          collectionId: schema.dictationLesson.collectionId,
          accent: schema.learner.accent,
          youtubeVideoId: schema.dictationLesson.youtubeVideoId,
          artist: schema.dictationLesson.artist,
        })
        .from(schema.dictationLesson)
        .innerJoin(
          schema.dictationCollection,
          eq(schema.dictationCollection.id, schema.dictationLesson.collectionId),
        )
        .innerJoin(schema.learner, eq(schema.learner.id, learnerId))
        .where(and(eq(schema.dictationLesson.id, lessonId), eq(schema.dictationLesson.state, "published")));
      if (!lesson) return null;

      const { accent, collectionId, youtubeVideoId, artist, ...rest } = lesson;
      const song = youtubeVideoId === null ? null : { youtubeVideoId, artist: artist ?? "" };
      const opened = { ...rest, accent, song };
      const lines = await db
        .select({
          id: schema.dictationLine.id,
          position: schema.dictationLine.position,
          speaker: schema.dictationLine.speaker,
          english: schema.dictationLine.english,
          vietnamese: schema.dictationLine.vietnamese,
          acceptedSpellings: schema.dictationLine.acceptedSpellings,
          pronunciations: schema.dictationLine.pronunciations,
          grammarHighlights: schema.dictationLine.grammarHighlights,
          audio: accent === "uk" ? schema.dictationLine.audioUk : schema.dictationLine.audioUs,
          startMs: schema.dictationLine.startMs,
        })
        .from(schema.dictationLine)
        .where(eq(schema.dictationLine.lessonId, lessonId))
        .orderBy(asc(schema.dictationLine.position));
      const points = lines.flatMap(({ grammarHighlights }) => grammarHighlights.map(({ point }) => point));
      const grammarLessonSlugs = await readLessonsTeaching(db, points, lesson.level);
      const notes = await readLineNotes(db, learnerId, lines.map(({ id }) => id));
      return {
        ...opened,
        lines: lines.map(({ id, startMs, grammarHighlights, ...line }, i) => {
          // Publishing requires it, and published lines do not change.
          if (!song && line.audio === null) throw new Error(`No ${accent} audio for line ${line.position} of "${lessonId}"`);
          if (song && startMs === null) throw new Error(`No start for line ${line.position} of "${lessonId}"`);
          const pronunciations = Object.fromEntries(
            line.pronunciations.map((word) => [
              word.word,
              {
                uk: { ipa: word.uk, audio: word.audioUk ?? null },
                us: { ipa: word.us, audio: word.audioUs ?? null },
              },
            ]),
          );
          const clip = song && startMs !== null ? { startMs, endMs: lines.at(i + 1)?.startMs ?? null } : null;
          return {
            ...line,
            pronunciations,
            audio: song ? null : line.audio,
            clip,
            grammar: highlightsToStudy(grammarHighlights, grammarLessonSlugs),
            note: notes.get(id) ?? "",
          };
        }),
        progress: await readProgress(db, learnerId, lessonId),
        nextLessonId: await nextLessonId(db, collectionId, lessonId),
      };
    },
  };
}

/** The published lesson after `lessonId` in the Dictation Collection, or null for its last. */
async function nextLessonId(db: Db, collectionId: string, lessonId: string): Promise<string | null> {
  const lessons = await db
    .select({ id: schema.dictationLesson.id })
    .from(schema.dictationLesson)
    .where(and(eq(schema.dictationLesson.collectionId, collectionId), eq(schema.dictationLesson.state, "published")))
    .orderBy(...LESSON_ORDER);
  return lessons.at(lessons.findIndex(({ id }) => id === lessonId) + 1)?.id ?? null;
}

/**
 * The published lessons `where` picks, in the order Learners go through
 * them, each with how many lines the Learner types: a Song Lesson's
 * repeated lines are not counted.
 */
async function publishedLessons(db: Db, where: SQL) {
  const lessons = await db
    .select({
      id: schema.dictationLesson.id,
      title: schema.dictationLesson.title,
      artist: schema.dictationLesson.artist,
      description: schema.dictationLesson.description,
      level: schema.dictationLesson.level,
      collection: { slug: schema.dictationCollection.slug, name: schema.dictationCollection.name },
      lineCount: count(schema.dictationLine.id),
      youtubeVideoId: schema.dictationLesson.youtubeVideoId,
    })
    .from(schema.dictationLesson)
    .innerJoin(schema.dictationCollection, eq(schema.dictationCollection.id, schema.dictationLesson.collectionId))
    .innerJoin(schema.dictationLine, eq(schema.dictationLine.lessonId, schema.dictationLesson.id))
    .where(and(where, eq(schema.dictationLesson.state, "published")))
    .groupBy(schema.dictationLesson.id, schema.dictationCollection.id)
    .orderBy(...LESSON_ORDER);
  // Only a song has repeated lines, so only a song's lines are needed to count them.
  const songIds = lessons.flatMap(({ id, youtubeVideoId }) => (youtubeVideoId ? [id] : []));
  const songLines =
    songIds.length === 0
      ? []
      : await db
          .select({ lessonId: schema.dictationLine.lessonId, english: schema.dictationLine.english })
          .from(schema.dictationLine)
          .where(inArray(schema.dictationLine.lessonId, songIds))
          .orderBy(asc(schema.dictationLine.position));
  return lessons.map(({ youtubeVideoId, ...lesson }) => {
    if (!youtubeVideoId) return lesson;
    const english = songLines.flatMap((line) => (line.lessonId === lesson.id ? [line.english] : []));
    return { ...lesson, lineCount: repeatedLinesOf(youtubeVideoId, english).filter((repeated) => !repeated).length };
  });
}

/** Where the Learner is with a lesson of `lineCount` lines, from how they stand with it. */
function standingOf(
  lineCount: number,
  standing: DictationStanding | undefined,
): Pick<DictationLessonToStudy, "status" | "percent" | "completions"> {
  const completions = standing?.completions ?? 0;
  if (standing?.underWay) {
    return { status: "in-progress", percent: Math.floor((standing.underWay.done * 100) / lineCount), completions };
  }
  return completions > 0 ? { status: "completed", percent: 100, completions } : { status: "not-started", percent: 0, completions };
}
