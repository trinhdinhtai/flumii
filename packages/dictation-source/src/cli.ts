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
import { audioFileName, fetchAudio, fetchSourceLesson, lessonIdFrom } from "./source";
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
