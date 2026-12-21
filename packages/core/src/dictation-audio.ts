import { and, asc, eq, isNull, or } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { Accent, CoreDeps } from ".";
import { DictationLessonNotDraftError } from "./dictation-lesson";
import { LINE_AUDIO_COLUMN as COLUMN, speakDictationLine, TtsNotConfiguredError } from "./dictation-line-audio";
import { ACCENTS, generateDictationWordAudio } from "./word-audio";

/** A Dictation Line's audio in one accent that could not be made. */
export type DictationAudioFailure = { position: number; accent: Accent };

/** How a run of generateDictationAudio went. */
export type DictationAudioRun = { made: number; failed: DictationAudioFailure[] };

/** Dictation audio actions only an Operator may take. Reached through asOperator. */
export function dictationAudio({ db, wordAudio }: CoreDeps) {
  return {
    /**
     * Speaks and stores, in both accents, the audio the lines of the
     * draft `lessonId` are missing, and counts only the files it saved. A line with no English yet
     * is left for later. One that fails is logged, listed and left
     * without audio, so the next run tries it again; it never stops the
     * rest. Throws TtsNotConfiguredError when no TTS is set up.
     */
    async generateDictationAudio(lessonId: string): Promise<DictationAudioRun> {
      if (!wordAudio) throw new TtsNotConfiguredError();
      const [lesson] = await db
        .select({ state: schema.dictationLesson.state })
        .from(schema.dictationLesson)
        .where(eq(schema.dictationLesson.id, lessonId));
      if (!lesson) throw new Error(`No Dictation Lesson "${lessonId}"`);
      if (lesson.state !== "draft") throw new DictationLessonNotDraftError();

      const lines = await db
        .select()
        .from(schema.dictationLine)
        .where(
          and(
            eq(schema.dictationLine.lessonId, lessonId),
            or(isNull(schema.dictationLine.audioUk), isNull(schema.dictationLine.audioUs)),
          ),
        )
        .orderBy(asc(schema.dictationLine.position));
      // A line with no voice is a line of a song, heard from its video.
      const jobs = lines.flatMap(({ voice, ...line }) =>
        line.english && voice
          ? ACCENTS.filter((accent) => line[COLUMN[accent]] === null).map((accent) => ({ line, voice, accent }))
          : [],
      );

      // A Lesson has a few dozen files at most, so they are made all at once.
      const outcomes = await Promise.all(
        jobs.map(async ({ line, voice, accent }): Promise<"made" | "skipped" | DictationAudioFailure> => {
          try {
            const url = await speakDictationLine(db, wordAudio, line.english, accent, voice);
            // Skipped when an Operator changed the line meanwhile: it needs
            // audio of its own, which the next run makes.
            const saved = await db
              .update(schema.dictationLine)
              .set({ [COLUMN[accent]]: url })
              .where(
                and(
                  eq(schema.dictationLine.id, line.id),
                  eq(schema.dictationLine.english, line.english),
                  eq(schema.dictationLine.voice, voice),
                  isNull(schema.dictationLine[COLUMN[accent]]),
                ),
              )
              .returning({ id: schema.dictationLine.id });
            return saved.length > 0 ? "made" : "skipped";
          } catch (error) {
            console.error(`No ${accent} audio for Dictation Line "${line.english}":`, error);
            return { position: line.position, accent };
          }
        }),
      );
      // The words alone, for Learners to hear one by one; they never stop publishing.
      await generateDictationWordAudio(db, wordAudio, lessonId);
      return {
        made: outcomes.filter((outcome) => outcome === "made").length,
        failed: outcomes.filter((outcome) => typeof outcome === "object"),
      };
    },
  };
}
