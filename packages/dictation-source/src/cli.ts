/**
 * Brings a lesson in from dailydictation.com as a Dictation Lesson. Run from
 * the root of the workspace:
 *
 *   pnpm dictation fetch <exercise address or id> <collection>/<slug>
 *   pnpm dictation build <collection>/<slug>
 *   pnpm dictation upload <collection>/<slug> [--env <file>]...
 *
 * See README.md for the steps.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import dotenv from "dotenv";
import path from "node:path";
import { buildLesson, knownPronunciations, makeDraft, type Draft } from "./draft";
import { r2ConfigFrom, uploadAudio } from "./r2";
import { audioFileName, fetchAudio, fetchSourceLesson, lessonIdFrom, type SourceLesson } from "./source";
import { decodeAudio, likelyVoice, medianPitch } from "./voice";
import { audioKey, lessonFile, lessonRefFrom, ROOT, workDir, type LessonRef } from "./work";

const CONTENT = path.join(ROOT, "content", "dictation");

const USAGE = `Usage:
  pnpm dictation fetch <exercise address or id> <collection>/<slug>
  pnpm dictation build <collection>/<slug>
  pnpm dictation upload <collection>/<slug> [--env <file>]...`;

/**
 * The pronunciations of every Dictation Lesson file but the lesson's own:
 * one from an earlier build must not stand in for the IPA its draft lacks.
 */
function pronunciationsBesides(ref: LessonRef) {
  return knownPronunciations(CONTENT, path.relative(CONTENT, lessonFile(ref)));
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2) + "\n");
}

/**
 * Saves the lesson's data as source.json and each line's audio, skipping
 * audio already there, then starts draft.json to fill in, unless there is
 * one already.
 */
async function fetchLesson(address: string, ref: LessonRef): Promise<void> {
  const lesson = await fetchSourceLesson(lessonIdFrom(address));
  const dir = workDir(ref);
  await mkdir(path.join(dir, "audio"), { recursive: true });
  await writeJson(path.join(dir, "source.json"), lesson);
  let fetched = 0;
  for (const { position, audioSrc } of lesson.challenges) {
    const file = path.join(dir, "audio", audioFileName(position));
    if (existsSync(file)) continue;
    await writeFile(file, await fetchAudio(audioSrc));
    fetched++;
  }
  console.log(`${lesson.name} (${lesson.levelName}): ${lesson.challenges.length} lines, ${fetched} audio files fetched, in ${dir}`);
  const pitches = await measureVoices(dir, lesson);
  const draftFile = path.join(dir, "draft.json");
  if (existsSync(draftFile)) console.log(`Kept the draft already in ${draftFile}`);
  else {
    const draft = makeDraft(lesson, await pronunciationsBesides(ref), pitches ?? new Map());
    await writeJson(draftFile, draft);
    const words = Object.keys(draft.pronunciations).length;
    console.log(`Fill in ${draftFile}: the title, description, speakers, Vietnamese and the IPA of ${words} new words.`);
  }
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

/** Writes the Dictation Lesson file of a filled-in draft, or lists what is still missing in it. */
async function build(ref: LessonRef): Promise<void> {
  const draft = JSON.parse(await readFile(path.join(workDir(ref), "draft.json"), "utf8")) as Draft;
  const file = lessonFile(ref);
  const { lesson, problems } = buildLesson(draft, await pronunciationsBesides(ref), ref);
  if (!lesson) {
    console.error(`The draft is not ready:\n${problems.map((problem) => `  ${problem}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  await writeJson(file, lesson);
  console.log(`Wrote ${path.relative(ROOT, file)}: ${lesson.lines.length} lines`);
}

/**
 * Puts the lesson's audio in the R2 bucket, under the keys its Dictation
 * Lesson file names. The R2 settings come from the environment, the root
 * .env, or the --env files given, a later file winning.
 */
async function upload(ref: LessonRef, envFiles: string[]): Promise<void> {
  const files = envFiles.length > 0 ? envFiles : [path.join(ROOT, ".env")];
  for (const file of files) dotenv.config({ path: path.resolve(ROOT, file), override: envFiles.length > 0, quiet: true });
  const config = r2ConfigFrom(process.env);
  const dir = path.join(workDir(ref), "audio");
  const names = (await readdir(dir)).filter((name) => name.endsWith(".mp3")).sort();
  const failed = await uploadAudio(
    config,
    names.map((name) => ({ key: audioKey(ref, name), read: () => readFile(path.join(dir, name)) })),
  );
  console.log(`Uploaded ${names.length - failed.length} of ${names.length} audio files to ${audioKey(ref, "")}`);
  if (failed.length > 0) {
    console.error(`Failed, run again to retry:\n${failed.map((key) => `  ${key}`).join("\n")}`);
    process.exitCode = 1;
  }
}

/** The values of each `--env <file>` in `args`, and the other arguments. */
function envFilesIn(args: string[]): { envFiles: string[]; rest: string[] } {
  const envFiles: string[] = [];
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--env" && args[i + 1]) envFiles.push(args[++i]!);
    else rest.push(args[i]!);
  }
  return { envFiles, rest };
}

async function main(args: string[]): Promise<void> {
  const [command, ...rest] = args;
  if (command === "fetch" && rest.length === 2) return fetchLesson(rest[0]!, lessonRefFrom(rest[1]!));
  if (command === "build" && rest.length === 1) return build(lessonRefFrom(rest[0]!));
  if (command === "upload") {
    const { envFiles, rest: refs } = envFilesIn(rest);
    if (refs.length === 1) return upload(lessonRefFrom(refs[0]!), envFiles);
  }
  console.error(USAGE);
  process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
