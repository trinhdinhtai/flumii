/**
 * Makes the British and American audio every Word in DATABASE_URL, Library
 * or Personal, is missing (ADR 0006). Safe to run again: Words with audio are skipped,
 * and ones that failed are tried again.
 *
 *   pnpm db:generate-audio
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore } from "@flumii/core";
import * as schema from "@flumii/db/schema";
import { wordAudioFromEnv } from "@/server/word-audio";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const wordAudio = wordAudioFromEnv();
  if (!wordAudio) {
    throw new Error("Set GOOGLE_TTS_API_KEY and every R2_ variable (.env.example)");
  }
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({
      db: drizzle({ client, schema }),
      clock: { now: () => new Date() },
      wordAudio,
    });
    const { made, failed } = await core.generateWordAudio();
    console.log(`Word audio: ${made} made, ${failed} failed`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
