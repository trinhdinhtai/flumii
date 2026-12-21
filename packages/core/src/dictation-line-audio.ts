import { createHash } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import * as schema from "@flumii/db/schema";
import type { Accent, Db } from ".";
import type { DictationVoice } from "./dictation-lesson";
import { saveAudioLength } from "./audio-length";
import type { WordAudio } from "./word-audio";

/** Thrown when Dictation audio is asked for but no TTS is set up. */
export class TtsNotConfiguredError extends Error {
  constructor() {
    super("Google TTS and R2 are not set up");
    this.name = "TtsNotConfiguredError";
  }
}

/**
 * Thrown when the new audio a changed line of a published Dictation Lesson
 * needs cannot be made in `accents`. Nothing was saved; trying again makes
 * it afresh.
 */
export class DictationLineAudioError extends Error {
  constructor(public readonly accents: Accent[]) {
    super(`No new audio for the Dictation Line in ${accents.join(", ")}`);
    this.name = "DictationLineAudioError";
  }
}

export const LINE_AUDIO_COLUMN = { uk: "audioUk", us: "audioUs" } as const;

/**
 * Where the audio of `english` said in `accent` and `voice` is stored. The
 * text is hashed exactly as written: letter case and punctuation change
 * how TTS says it.
 */
function audioKey(english: string, accent: Accent, voice: DictationVoice): string {
  const hash = createHash("sha256").update(english).digest("hex");
  return `dictation/${accent}/${voice}/${hash}.mp3`;
}

/** The audio another Dictation Line already has for the same words, accent and voice, or null. */
async function sharedAudio(db: Db, english: string, accent: Accent, voice: DictationVoice) {
  const column = schema.dictationLine[LINE_AUDIO_COLUMN[accent]];
  const [other] = await db
    .select({ url: column })
    .from(schema.dictationLine)
    .where(
      and(eq(schema.dictationLine.english, english), eq(schema.dictationLine.voice, voice), isNotNull(column)),
    )
    .limit(1);
  return other?.url ?? null;
}

/**
 * The URL of `english` said in `accent` and `voice`: the file another line
 * already has, or one spoken and stored now, with its length. Throws when TTS or the store
 * fails.
 */
export async function speakDictationLine(
  db: Db,
  wordAudio: WordAudio,
  english: string,
  accent: Accent,
  voice: DictationVoice,
): Promise<string> {
  const shared = await sharedAudio(db, english, accent, voice);
  if (shared) return shared;
  const audio = await wordAudio.synthesizer.speak(english, accent, voice);
  const url = await wordAudio.store.put(audioKey(english, accent, voice), audio);
  await saveAudioLength(db, url, audio);
  return url;
}
