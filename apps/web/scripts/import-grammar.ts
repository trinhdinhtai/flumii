/**
 * Imports every Grammar Lesson file in content/grammar/, at any depth and
 * in the order of their paths, into DATABASE_URL. Creates the lessons
 * their level does not have yet, and gives lessons already there the Grammar
 * Points of their file when they teach none: see importGrammarLessons in
 * packages/core/src/grammar-import.ts. With GOOGLE_TTS_API_KEY and R2 set, it makes
 * each new lesson's audio and publishes it; without them the lessons stay
 * drafts. Run again to finish any left as drafts.
 *
 *   pnpm db:import-grammar
 *   pnpm db:import-grammar --update   also replaces the explanation of lessons
 *                                     already there with the one in their file,
 *                                     over any change an Operator made to it,
 *                                     adds the file's exercises they lack, and gives
 *                                     those they have the file's difficulty and point
 *
 * `points` are codes of packages/core/src/grammar-point.ts. An exercise may say its
 * `difficulty`, 1 to 3, and its `point`, one of the lesson's. A file, e.g. content/grammar/a1/01-to-be.json:
 *
 *   {
 *     "title": "Động từ to be",
 *     "level": "A1",
 *     "points": ["to-be"],
 *     "explanation": "Động từ **to be** có ba dạng ở hiện tại…\n\nĐoạn sau…",
 *     "examples": [{ "english": "I **am** a student.", "vietnamese": "Tôi là học sinh." }],
 *     "exercises": [
 *       { "kind": "choice", "prompt": "She ___ happy.", "options": ["is", "are", "am", "be"], "answer": 0, "explanation": "…", "difficulty": 1, "point": "to-be" },
 *       { "kind": "gap", "prompt": "They ___ late.", "answers": ["aren't"], "explanation": "…" },
 *       { "kind": "order", "prompt": "Bạn có mệt không?", "orders": [["are", "you", "tired"]], "end": "?", "explanation": "…" },
 *       { "kind": "correction", "prompt": "She very tall.", "answers": ["She is very tall."], "explanation": "…" },
 *       { "kind": "rewrite", "prompt": "They are late.", "instruction": "Đổi sang phủ định.", "answers": ["They aren't late."], "explanation": "…" }
 *       { "kind": "cloze", "prompt": "I ___ (be) tired. They ___ (be) not.", "gaps": [["am"], ["are"]], "explanation": "…" },
 *       { "kind": "judge", "prompt": "They are late.", "correct": true, "explanation": "…" },
 *       { "kind": "judge", "prompt": "He tired.", "correct": false, "corrections": ["He is tired."], "explanation": "…" },
 *       { "kind": "matching", "prompt": "Ghép hai vế thành câu đúng.", "pairs": [{ "left": "I", "right": "am tired." }, …], "explanation": "…" }
 *     ]
 *   }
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
  const args = process.argv.slice(2);
  const unknown = args.filter((arg) => arg !== "--update");
  if (unknown.length > 0) throw new Error(`Unknown option: ${unknown.join(" ")}`);
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const problems: string[] = [];
  const files = await readLessonFiles(problems);
  if (problems.length > 0) throw new GrammarImportValidationError(problems);

  const wordAudio = wordAudioFromEnv();
  if (!wordAudio) console.warn("No audio: set GOOGLE_TTS_API_KEY and every R2_ variable, or the lessons stay drafts");

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({ db: drizzle({ client, schema }), clock: { now: () => new Date() }, wordAudio });
    const { created, updated, exercisesAdded, exercisesUpdated, pointsNotTaught, pointsAdded, published, unpublished } =
      await core.importGrammarLessons(files, { update: args.includes("--update") });
    console.log(
      `Read ${files.length} Grammar Lesson file(s): ${created.length} created, ${updated.length} updated, ${exercisesAdded.length} given exercises, ${exercisesUpdated.length} given difficulties or points of exercises, ${pointsAdded.length} given Grammar Points, ${published.length} published, ${unpublished.length} still drafts`,
    );
    for (const lesson of updated) console.log(`  updated ${lesson}`);
    for (const lesson of exercisesAdded) console.log(`  added exercises to ${lesson}`);
    for (const lesson of exercisesUpdated) console.log(`  updated difficulties or points of exercises of ${lesson}`);
    for (const { lesson, points } of pointsNotTaught) {
      console.warn(`  ${lesson} does not teach ${points.join(", ")}: new exercises about it were left out`);
    }
    for (const lesson of pointsAdded) console.log(`  added Grammar Points to ${lesson}`);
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
