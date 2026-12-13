import { createHash } from "node:crypto";
import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { DictationVoice } from "./dictation-lesson";
import { writtenWords } from "./dictation-text";
import { isLibraryWord } from "./library-word";
import type { Accent, CoreDeps } from ".";

/** Says English aloud with TTS. */
export type SpeechSynthesizer = {
  /**
   * MP3 audio of `text` spoken in `accent`, by a female voice unless
   * `voice` says otherwise. Words are always said by the female voice.
   */
  speak(text: string, accent: Accent, voice?: DictationVoice): Promise<Uint8Array<ArrayBuffer>>;
};

/** Keeps audio files where Learners' browsers can fetch them. */
export type AudioStore = {
  /** Stores `audio` as `key`, replacing any file there, and gives its public URL. */
  put(key: string, audio: Uint8Array<ArrayBuffer>): Promise<string>;
};

/** What making Word and Dictation Line audio needs (ADR 0006, ADR 0008). */
export type WordAudio = {
  synthesizer: SpeechSynthesizer;
  store: AudioStore;
};

/** How a run of generateWordAudio went: audio files made and failed. */
export type AudioRun = { made: number; failed: number };

export const ACCENTS = ["uk", "us"] as const satisfies Accent[];

const COLUMN = { uk: "audioUk", us: "audioUs" } as const;

/**
 * Where the audio of `term` in `accent` is stored. Words with the same
 * term, whatever its case, share one file.
 */
function audioKey(term: string, accent: Accent): string {
  const hash = createHash("sha256").update(term.toLowerCase()).digest("hex");
  return `words/${accent}/${hash}.mp3`;
}

/** The audio of `term` in `accent` a Library Word has already, or null. */
async function sharedAudio(db: CoreDeps["db"], term: string, accent: Accent) {
  const column = schema.word[COLUMN[accent]];
  const [other] = await db
    .select({ url: column })
    .from(schema.word)
    .where(
      and(
        eq(sql`lower(${schema.word.term})`, term.toLowerCase()),
        isNotNull(column),
        isLibraryWord,
      ),
    )
    .limit(1);
  return other?.url ?? null;
}

/**
 * Gives every word of the Dictation Lines of `lessonId`, or of every
 * Dictation Lesson, that has a pronunciation its audio in both accents,
 * said on its own like a Word: in the same file a Library Word with that
 * term has, or one made with TTS. One that fails is logged and left for
 * the next run; it never stops the rest.
 */
export async function generateDictationWordAudio(
  db: CoreDeps["db"],
  wordAudio: WordAudio,
  lessonId?: string,
): Promise<AudioRun> {
  const lines = await db
    .select({
      id: schema.dictationLine.id,
      english: schema.dictationLine.english,
      pronunciations: schema.dictationLine.pronunciations,
    })
    .from(schema.dictationLine)
    .where(lessonId === undefined ? undefined : eq(schema.dictationLine.lessonId, lessonId));

  // Each term once, whatever its case: the file is named by the term in lower case.
  const wanted = new Map<string, { term: string; accent: Accent; url?: string }>();
  const need = (term: string, accent: Accent) => `${accent}:${term.toLowerCase()}`;
  for (const line of lines) {
    const written = writtenWords(line.english);
    for (const word of line.pronunciations) {
      const term = written.get(word.word);
      for (const accent of ACCENTS) {
        const key = term && need(term, accent);
        if (key && !word[COLUMN[accent]] && !wanted.has(key)) wanted.set(key, { term, accent });
      }
    }
  }

  const run = { made: 0, failed: 0 };
  const queue = [...wanted.values()];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let job; (job = queue.shift()); ) {
        try {
          job.url =
            (await sharedAudio(db, job.term, job.accent)) ??
            (await wordAudio.store.put(
              audioKey(job.term, job.accent),
              await wordAudio.synthesizer.speak(job.term, job.accent),
            ));
          run.made++;
        } catch (error) {
          console.error(`No ${job.accent} audio for the Dictation word "${job.term}":`, error);
          run.failed++;
        }
      }
    }),
  );

  for (const line of lines) {
    const written = writtenWords(line.english);
    let changed = false;
    const pronunciations = line.pronunciations.map((word) => {
      const term = written.get(word.word);
      const heard = { ...word };
      for (const accent of ACCENTS) {
        const url = term && !word[COLUMN[accent]] ? wanted.get(need(term, accent))?.url : undefined;
        if (url) {
          heard[COLUMN[accent]] = url;
          changed = true;
        }
      }
      return heard;
    });
    if (!changed) continue;
    // Skipped when the line changed meanwhile: the next run sees it afresh.
    await db
      .update(schema.dictationLine)
      .set({ pronunciations })
      .where(and(eq(schema.dictationLine.id, line.id), eq(schema.dictationLine.english, line.english)));
  }
  return run;
}

export function wordAudios({ db, wordAudio }: CoreDeps) {
  return {
    /**
     * Makes the audio of the words of Dictation Lines: see
     * generateDictationWordAudio. Does nothing without TTS.
     */
    async generateDictationWordAudio(lessonId?: string): Promise<AudioRun> {
      if (!wordAudio) return { made: 0, failed: 0 };
      return generateDictationWordAudio(db, wordAudio, lessonId);
    },

    /**
     * Speaks and stores the audio the Library Words `wordIds`, or else
     * every Library Word, are missing, and says how many files it made and
     * how many it could not. One that fails is logged and left null, so the
     * next run tries it again; it never stops the rest.
     */
    async generateWordAudio(wordIds?: string[]): Promise<AudioRun> {
      const run = { made: 0, failed: 0 };
      if (!wordAudio) return run;
      const words = await db
        .select({
          id: schema.word.id,
          term: schema.word.term,
          audioUk: schema.word.audioUk,
          audioUs: schema.word.audioUs,
        })
        .from(schema.word)
        .where(
          and(
            or(isNull(schema.word.audioUk), isNull(schema.word.audioUs)),
            // Personal Words have no audio for now.
            isLibraryWord,
            wordIds === undefined ? undefined : inArray(schema.word.id, wordIds),
          ),
        );
      for (const word of words) {
        for (const accent of ACCENTS) {
          if (word[COLUMN[accent]] !== null) continue;
          try {
            const url =
              (await sharedAudio(db, word.term, accent)) ??
              (await wordAudio.store.put(
                audioKey(word.term, accent),
                await wordAudio.synthesizer.speak(word.term, accent),
              ));
            // Skipped when an Operator changed the term meanwhile: that term
            // needs its own audio.
            await db
              .update(schema.word)
              .set({ [COLUMN[accent]]: url })
              .where(
                and(
                  eq(schema.word.id, word.id),
                  eq(schema.word.term, word.term),
                  isNull(schema.word[COLUMN[accent]]),
                ),
              );
            run.made++;
          } catch (error) {
            console.error(`No ${accent} audio for "${word.term}":`, error);
            run.failed++;
          }
        }
      }
      return run;
    },
  };
}
