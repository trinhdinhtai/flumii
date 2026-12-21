/**
 * Turns the Operator flag on or off for the account with an email in
 * DATABASE_URL. The account must have signed in at least once.
 *
 *   pnpm db:set-operator someone@example.com        # turn on
 *   pnpm db:set-operator someone@example.com --off  # turn off
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { setOperator } from "@flumii/core/operator";
import * as schema from "@flumii/db/schema";

async function main() {
  const args = process.argv.slice(2);
  const off = args.includes("--off");
  const [email, ...rest] = args.filter((arg) => arg !== "--off");
  if (!email || rest.length > 0) {
    throw new Error("Usage: pnpm db:set-operator <email> [--off]");
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

  const client = postgres(process.env.DATABASE_URL, { max: 1 });
  try {
    const db = drizzle({ client, schema });
    if (!(await setOperator(db, email, !off))) {
      throw new Error(`No account with email ${email}. Sign in once first.`);
    }
    console.log(`${email} is ${off ? "no longer" : "now"} an Operator.`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
