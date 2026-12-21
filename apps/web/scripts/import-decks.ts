/**
 * Imports every course file in content/courses/, Curated Deck file in
 * content/decks/ and word file in content/words/, at any depth, into
 * DATABASE_URL. Only creates Courses, Decks and Library Words that do not
 * exist yet: see importContent in packages/core/src/curated-deck.ts. Then makes
 * the audio new Words are missing, when Word audio is set up.
 *
 *   pnpm db:import-decks
 */
import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  createCore,
  CuratedDeckValidationError,
  type ContentFile,
} from "@flumii/core";
import * as schema from "@flumii/db/schema";
import { wordAudioFromEnv } from "@/server/word-audio";

/**
 * The JSON files of content/`folder` and its subfolders, adding any that do
 * not parse to `problems`.
 */
async function readContentFiles(folder: string, problems: string[]) {
  const dir = path.join(import.meta.dirname, "../../../content", folder);
  const names = (await readdir(dir, { recursive: true }))
    .map((name) => name.replaceAll(path.sep, "/"))
    .filter((name) => name.endsWith(".json"))
    .sort();
  const files: ContentFile[] = [];
  for (const name of names) {
    const source = `content/${folder}/${name}`;
    try {
      files.push({
        source,
        content: JSON.parse(await readFile(path.join(dir, name), "utf8")),
      });
    } catch (error) {
      problems.push(`${source}: ${(error as Error).message}`);
    }
  }
  return files;
}

/** Describes what an import did, e.g. "2 created, 1 skipped (already exist: a)". */
function describeImported({ created, skipped }: { created: number; skipped: string[] }) {
  const which = skipped.length ? ` (already exist: ${skipped.join(", ")})` : "";
  return `${created} created, ${skipped.length} skipped${which}`;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const problems: string[] = [];
  const files = {
    courses: await readContentFiles("courses", problems),
    decks: await readContentFiles("decks", problems),
    words: await readContentFiles("words", problems),
  };
  if (problems.length > 0) throw new CuratedDeckValidationError(problems);

  const wordAudio = wordAudioFromEnv();
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({
      db: drizzle({ client, schema }),
      clock: { now: () => new Date() },
      wordAudio,
    });
    const { courses, decks, words } = await core.importContent(files);
    console.log(
      `Imported ${files.courses.length} course file(s), ${files.decks.length} deck file(s) and ${files.words.length} word file(s).\n` +
        `  Courses: ${describeImported(courses)}\n` +
        `  Decks: ${describeImported(decks)}\n` +
        `  Words: ${words.created} created, ${words.reused} reused from the Word Library`,
    );
    if (wordAudio) {
      const audio = await core.generateWordAudio();
      console.log(`  Audio: ${audio.made} made, ${audio.failed} failed`);
      if (audio.failed > 0) process.exitCode = 1;
    } else {
      console.log("  Audio: not set up, skipped (see .env.example)");
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  if (error instanceof CuratedDeckValidationError) {
    console.error(`Nothing imported. Fix these problems:\n${error.problems.map((p) => `  ${p}`).join("\n")}`);
  } else {
    console.error(error);
  }
  process.exit(1);
});
