/**
 * Imports every Grammar Lesson file in content/grammar/, at any depth, into
 * DATABASE_URL. Only creates lessons that do not exist yet: see
 * importGrammarLessons in src/core/grammar-import.ts. Files are read in
 * name order, which is the order lessons take at the end of their level,
 * so name them 01-..., 02-... With GOOGLE_TTS_API_KEY and R2 set, each new
 * lesson gets its examples' audio and is published; otherwise, or when its
 * audio fails, it stays a draft to finish in the app.
 *
 *   pnpm db:import-grammar
 *
 * A file, e.g. content/grammar/a1/01-verb-to-be.json:
 *
 *   {
 *     "title": "Động từ to be",
 *     "level": "A1",                        // A1, A2, B1, B2 or C1
 *     "explanation": "Dùng **am/is/are** để …\n\nCông thức: …",
 *     "examples": [
 *       { "english": "She **is** a teacher.", "vietnamese": "Cô ấy là giáo viên." }
 *     ]
 *   }
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore, GrammarImportValidationError, type ContentFile } from "@/core";
import * as schema from "@/db/schema";
import { wordAudioFromEnv } from "@/server/word-audio";

/** The JSON files of content/grammar and its subfolders, adding any that do not parse to `problems`. */
async function readLessonFiles(problems: string[]): Promise<ContentFile[]> {
  const dir = path.join(process.cwd(), "content", "grammar");
  const names = (await readdir(dir, { recursive: true }).catch(() => []))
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

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const wordAudio = wordAudioFromEnv();
    if (!wordAudio) console.warn("No audio: set GOOGLE_TTS_API_KEY and every R2_ variable; new lessons stay drafts");
    const core = createCore({ db: drizzle({ client, schema }), clock: { now: () => new Date() }, wordAudio });
    const { created, published, drafts, skipped } = await core.importGrammarLessons(files);
    const which = skipped.length ? ` (already exist: ${skipped.join(", ")})` : "";
    console.log(`Imported ${files.length} Grammar Lesson file(s): ${created} created, ${skipped.length} skipped${which}`);
    console.log(`${published} published`);
    if (drafts.length > 0) {
      console.warn(`Left as drafts, to finish in the app: ${drafts.join(", ")}`);
      process.exitCode = 1;
    }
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
