/**
 * Gives every Learner in DATABASE_URL the lá (XP) their learning from
 * before lá existed earns, toward their total only: see convertPastXp in
 * packages/core/src/xp-conversion.ts. Run it once, after the deploy that brought
 * lá to production; running it again changes nothing.
 *
 *   pnpm db:convert-xp
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { createCore } from "@flumii/core";
import * as schema from "@flumii/db/schema";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const core = createCore({ db: drizzle({ client, schema }), clock: { now: () => new Date() } });
    const { learners, xp } = await core.convertPastXp();
    console.log(`Converted past learning to ${xp} lá for ${learners} Learner(s).`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
