/**
 * Imports every Dictation Lesson file in content/dictation/, at any depth,
 * into DATABASE_URL, published. Only creates lessons that do not exist
 * yet, and gives those that do the description they lack and, once, the
 * Grammar Highlights of their file: see importDictationLessons in packages/core/src/dictation-import.ts. Each line's
 * audio is a key in the R2 bucket at R2_PUBLIC_URL; the files must
 * be uploaded first. The audio of every lesson to be created is checked
 * before anything is imported; that of lessons that exist is not, since
 * their audio stays as it is, so a run takes as long as its new lessons, not all of them.
 * With GOOGLE_TTS_API_KEY and R2 set, it then gives every word with a
 * pronunciation its audio, said alone; run again to retry any that failed.
 *
 *   pnpm db:import-dictation
 *
 * A file, e.g. content/dictation/short-stories/01-first-snowfall.json:
 *
 *   {
 *     "collection": "truyen-ngan",          // the slug of a Dictation Collection
 *     "title": "Tuyết đầu mùa",
 *     "description": "Ngày tuyết rơi đầu tiên và cảm xúc của cả nhà.",   // optional, gives no line away
 *     "level": "A1",
 *     "lines": [{
 *       "speaker": "Người kể", "voice": "female",
 *       "english": "Today is November 26th.", "vietnamese": "Hôm nay là ngày 26 tháng 11.",
 *       "audio": "dictation/short-stories/first-snowfall/01.mp3",   // or { "uk": key, "us": key }
 *       "acceptedSpellings": [{ "phrase": "26th", "spelling": "twenty-sixth" }],   // optional
 *       // Optional, at most 2 a line and each point twice a lesson: a code from
 *       // packages/core/src/grammar-point.ts, whole words of the line in order, and why, in Vietnamese.
 *       // How to choose and write them: docs/grammar-highlight-guide.md.
 *       "grammarHighlights": [{ "point": "to-be", "phrases": ["is"], "explanation": "Chủ ngữ today là số ít nên dùng is." }]
 *     }]
 *   }
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore, DictationImportValidationError, type ContentFile } from "@flumii/core";
import * as schema from "@flumii/db/schema";
import { wordAudioFromEnv } from "@/server/word-audio";

/** The JSON files of content/dictation and its subfolders, adding any that do not parse to `problems`. */
async function readLessonFiles(problems: string[]): Promise<ContentFile[]> {
  const dir = path.join(import.meta.dirname, "../../../content", "dictation");
  const names = (await readdir(dir, { recursive: true }))
    .map((name) => name.replaceAll(path.sep, "/"))
    .filter((name) => name.endsWith(".json"))
    .sort();
  const files: ContentFile[] = [];
  for (const name of names) {
    const source = `content/dictation/${name}`;
    try {
      files.push({ source, content: JSON.parse(await readFile(path.join(dir, name), "utf8")) });
    } catch (error) {
      problems.push(`${source}: ${(error as Error).message}`);
    }
  }
  return files;
}

/** Every audio key the files name, with the file naming it. */
function audioKeys(files: ContentFile[]): Map<string, string> {
  const keys = new Map<string, string>();
  for (const { source, content } of files) {
    const lines = (content as { lines?: unknown })?.lines;
    if (!Array.isArray(lines)) continue;
    for (const line of lines) {
      const audio = (line as { audio?: unknown })?.audio;
      const named = typeof audio === "object" && audio ? Object.values(audio) : [audio];
      for (const key of named) if (typeof key === "string") keys.set(key, source);
    }
  }
  return keys;
}

/**
 * A HEAD request to `url`, tried up to 4 times while there is no answer or a
 * server error: a public r2.dev bucket drops some of many requests at once.
 * Null when it never answers.
 */
async function headWithRetry(url: string): Promise<Response | null> {
  let response: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    response = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (response && response.status < 500) return response;
  }
  return response;
}

/** Adds to `problems` each key that is not in the bucket at `audioUrl`. */
async function checkAudio(keys: Map<string, string>, audioUrl: string, problems: string[]) {
  const queue = [...keys];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let item; (item = queue.shift()); ) {
        const [key, source] = item;
        const response = await headWithRetry(`${audioUrl}/${key}`);
        if (!response?.ok) problems.push(`${source}: audio "${key}" is not in the bucket (${response?.status ?? "no answer"})`);
      }
    }),
  );
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const audioUrl = process.env.R2_PUBLIC_URL?.replace(/\/+$/, "");
  if (!audioUrl) throw new Error("R2_PUBLIC_URL is not set (.env.example)");

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const wordAudio = wordAudioFromEnv();
    const core = createCore({ db: drizzle({ client, schema }), clock: { now: () => new Date() }, wordAudio });

    const problems: string[] = [];
    const files = await readLessonFiles(problems);
    const keys = audioKeys(await core.dictationLessonFilesToCreate(files));
    console.log(`Checking ${keys.size} audio file(s) of the lessons to create`);
    await checkAudio(keys, audioUrl, problems);
    if (problems.length > 0) throw new DictationImportValidationError(problems.sort());

    const { created, described, filled, unmatched, skipped } = await core.importDictationLessons(files, audioUrl);
    const which = skipped.length ? ` (already exist: ${skipped.join(", ")})` : "";
    console.log(
      `Imported ${files.length} Dictation Lesson file(s): ${created} created, ${described} given a description, ${filled} given Grammar Highlights, ${skipped.length} skipped${which}`,
    );
    if (unmatched.length > 0) {
      const count = unmatched.reduce((sum, { lines }) => sum + lines.length, 0);
      console.warn(`Grammar Highlights of ${count} line(s) passed over, their English no longer the file's:`);
      for (const { lesson, lines } of unmatched) console.warn(`  ${lesson}: ${lines.map((line) => JSON.stringify(line)).join(", ")}`);
    }
    if (!wordAudio) {
      console.warn("No audio for single words: set GOOGLE_TTS_API_KEY and every R2_ variable, then run again");
      return;
    }
    const { made, failed } = await core.generateDictationWordAudio();
    console.log(`Word audio for Dictation Lines: ${made} made or reused, ${failed} failed`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  if (error instanceof DictationImportValidationError) {
    console.error(`Nothing imported. Fix these problems:\n${error.problems.map((p) => `  ${p}`).join("\n")}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
