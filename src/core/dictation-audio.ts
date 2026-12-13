import { createHash } from "node:crypto";
import { and, asc, eq, isNotNull, isNull, or } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { Accent, CoreDeps } from ".";
import { DictationLessonNotDraftError, type DictationVoice } from "./dictation-lesson";
import { ACCENTS, generateDictationWordAudio } from "./word-audio";

/** Thrown when Dictation audio is asked for but no TTS is set up. */
export class TtsNotConfiguredError extends Error {
  constructor() {
    super("Google TTS and R2 are not set up");
    this.name = "TtsNotConfiguredError";
  }
}

/** A Dictation Line's audio in one accent that could not be made. */
export type DictationAudioFailure = { position: number; accent: Accent };

/** How a run of generateDictationAudio went. */
export type DictationAudioRun = { made: number; failed: DictationAudioFailure[] };

const COLUMN = { uk: "audioUk", us: "audioUs" } as const;

/**
 * Where the audio of `english` said in `accent` and `voice` is stored. The
 * text is hashed exactly as written: letter case and punctuation change
 * how TTS says it.
 */
function audioKey(english: string, accent: Accent, voice: DictationVoice): string {
  const hash = createHash("sha256").update(english).digest("hex");
  return `dictation/${accent}/${voice}/${hash}.mp3`;
}

/** Dictation audio actions only an Operator may take. Reached through asOperator. */
export function dictationAudio({ db, wordAudio }: CoreDeps) {
  /** The audio another Dictation Line already has for the same words, accent and voice, or null. */
  async function sharedAudio(english: string, accent: Accent, voice: DictationVoice) {
    const column = schema.dictationLine[COLUMN[accent]];
    const [other] = await db
      .select({ url: column })
      .from(schema.dictationLine)
      .where(
        and(
          eq(schema.dictationLine.english, english),
          eq(schema.dictationLine.voice, voice),
          isNotNull(column),
        ),
      )
      .limit(1);
    return other?.url ?? null;
  }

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
      const jobs = lines.flatMap((line) =>
        line.english
          ? ACCENTS.filter((accent) => line[COLUMN[accent]] === null).map((accent) => ({ line, accent }))
          : [],
      );

      // A Lesson has a few dozen files at most, so they are made all at once.
      const outcomes = await Promise.all(
        jobs.map(async ({ line, accent }): Promise<"made" | "skipped" | DictationAudioFailure> => {
          try {
            const url =
              (await sharedAudio(line.english, accent, line.voice)) ??
              (await wordAudio.store.put(
                audioKey(line.english, accent, line.voice),
                await wordAudio.synthesizer.speak(line.english, accent, line.voice),
              ));
            // Skipped when an Operator changed the line meanwhile: it needs
            // audio of its own, which the next run makes.
            const saved = await db
              .update(schema.dictationLine)
              .set({ [COLUMN[accent]]: url })
              .where(
                and(
                  eq(schema.dictationLine.id, line.id),
                  eq(schema.dictationLine.english, line.english),
                  eq(schema.dictationLine.voice, line.voice),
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
