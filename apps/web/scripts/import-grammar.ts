/**
 * Imports every Grammar Lesson file in content/grammar/, at any depth and
 * in the order of their paths, into DATABASE_URL. Creates the lessons
 * their level does not have yet, and gives those it has their Grammar
 * Points when they have none: see importGrammarLessons in
 * packages/core/src/grammar-import.ts. With GOOGLE_TTS_API_KEY and R2 set, it makes
 * each new lesson's audio and publishes it; without them the lessons stay
 * drafts. Run again to finish any left as drafts.
 *
 *   pnpm db:import-grammar
 *
 * A file, e.g. content/grammar/a1/01-to-be.json:
 *
 *   {
 *     "title": "Động từ to be",
 *     "level": "A1",
 *     "points": ["to-be"],
 *     "explanation": "Động từ **to be** có ba dạng ở hiện tại…\n\nĐoạn sau…",
 *     "examples": [{ "english": "I **am** a student.", "vietnamese": "Tôi là học sinh." }]
 *   }
 *
 * `points` are the keys of the Grammar Points it teaches, one or more from
 * packages/core/src/grammar-point.ts.
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore, GrammarImportValidationError, type ContentFile } from "@flumii/core";
import * as schema from "@flumii/db/schema";
import { wordAudioFromEnv } from "@/server/word-audio";

/** The JSON files of content/grammar and its subfolders, adding any that do not parse to `problems`. */
async function readLessonFiles(problems: string[]): Promise<ContentFile[]> {
  const dir = path.join(import.meta.dirname, "../../../content", "grammar");
  const names = (await readdir(dir, { recursive: true }))
    .map((name) => name.replaceAll(path.sep, "/"))
    .filter((name) => name.endsWith(".json"))
    .sort();
  const files: ContentFile[] = [];
  for (const name of names) {
    const source = `content/grammar/${name}`;
    try {
      files.push({ source, content: JSON.parse(await readFile(path.join(dir, name), "utf8")) });
    } catch (error) {
      problems.push(`${source}: ${(error as Error).message}`);
    }
  }
  return files;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const problems: string[] = [];
  const files = await readLessonFiles(problems);
  if (problems.length > 0) throw new GrammarImportValidationError(problems);

  const wordAudio = wordAudioFromEnv();
  if (!wordAudio) console.warn("No audio: set GOOGLE_TTS_API_KEY and every R2_ variable, or the lessons stay drafts");

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({ db: drizzle({ client, schema }), clock: { now: () => new Date() }, wordAudio });
    const { created, published, givenPoints, unpublished } = await core.importGrammarLessons(files);
    console.log(
      `Read ${files.length} Grammar Lesson file(s): ${created.length} created, ${published.length} published, ${givenPoints.length} given Grammar Points, ${unpublished.length} still drafts`,
    );
    for (const { lesson, reasons } of unpublished) {
      console.warn(`  ${lesson}: ${reasons.map((r) => JSON.stringify(r)).join(", ")}`);
    }
    if (unpublished.length > 0) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  if (error instanceof GrammarImportValidationError) {
    console.error(`Nothing imported. Fix these problems:\n${error.problems.map((p) => `  ${p}`).join("\n")}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
