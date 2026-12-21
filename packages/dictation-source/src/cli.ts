/**
 * Brings a lesson in from dailydictation.com as a Dictation Lesson. Run from
 * the root of the workspace:
 *
 *   pnpm dictation fetch <exercise address or id> <collection>/<slug>
 *
 * See README.md for the steps.
 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { audioFileName, fetchAudio, fetchSourceLesson, lessonIdFrom, type SourceLesson } from "./source";
import { decodeAudio, likelyVoice, medianPitch } from "./voice";
import { lessonRefFrom, workDir, type LessonRef } from "./work";

const USAGE = `Usage:
  pnpm dictation fetch <exercise address or id> <collection>/<slug>`;

/** Saves the lesson's data as source.json and each line's audio, skipping audio already there. */
async function fetchLesson(address: string, ref: LessonRef): Promise<void> {
  const lesson = await fetchSourceLesson(lessonIdFrom(address));
  const dir = workDir(ref);
  await mkdir(path.join(dir, "audio"), { recursive: true });
  await writeFile(path.join(dir, "source.json"), JSON.stringify(lesson, null, 2) + "\n");
  let fetched = 0;
  for (const { position, audioSrc } of lesson.challenges) {
    const file = path.join(dir, "audio", audioFileName(position));
    if (existsSync(file)) continue;
    await writeFile(file, await fetchAudio(audioSrc));
    fetched++;
  }
  console.log(`${lesson.name} (${lesson.levelName}): ${lesson.challenges.length} lines, ${fetched} audio files fetched, in ${dir}`);
  const pitches = await measureVoices(dir, lesson);
  if (pitches) {
    for (const { position, content } of lesson.challenges) {
      const pitch = pitches.get(position) ?? null;
      const hz = pitch === null ? "   ?" : String(Math.round(pitch)).padStart(4);
      console.log(`${String(position).padStart(3)} ${hz} Hz ${(likelyVoice(pitch) ?? "?").padEnd(6)} ${content}`);
    }
  }
}

/**
 * The median pitch of each line's audio, by position, to tell the speakers
 * apart; null, with a warning, when ffmpeg is not on the PATH.
 */
async function measureVoices(dir: string, lesson: SourceLesson): Promise<Map<number, number | null> | null> {
  const pitches = new Map<number, number | null>();
  for (const { position } of lesson.challenges) {
    try {
      pitches.set(position, medianPitch(await decodeAudio(path.join(dir, "audio", audioFileName(position)))));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      console.warn("ffmpeg is not on the PATH, so the voices were not measured.");
      return null;
    }
  }
  return pitches;
}

async function main(args: string[]): Promise<void> {
  const [command, ...rest] = args;
  if (command === "fetch" && rest.length === 2) return fetchLesson(rest[0]!, lessonRefFrom(rest[1]!));
  console.error(USAGE);
  process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
