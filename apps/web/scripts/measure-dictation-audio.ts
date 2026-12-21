/**
 * Keeps how long each Dictation Line's audio plays, for the lines in
 * DATABASE_URL whose audio has no length yet: files uploaded for imported
 * lessons, and any made before lengths were kept. Run it after
 * `pnpm db:import-dictation`; run again to retry any that failed.
 *
 *   pnpm db:measure-dictation-audio
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore } from "@flumii/core";
import * as schema from "@flumii/db/schema";

async function load(url: string): Promise<Uint8Array> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({ db: drizzle({ client, schema }), clock: { now: () => new Date() } });
    const { measured, failed } = await core.measureDictationAudio(load);
    console.log(`Dictation audio lengths: ${measured} kept, ${failed} failed`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
