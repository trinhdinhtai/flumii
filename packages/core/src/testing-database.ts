import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { fuzzystrmatch } from "@electric-sql/pglite/contrib/fuzzystrmatch";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { TestProject } from "vitest/node";
import { migrationsFolder } from "@flumii/db/migrations";

declare module "vitest" {
  export interface ProvidedContext {
    /** The file with the dump of the migrated database every test starts from. */
    migratedDatabase: string;
  }
}

/**
 * Before the tests run, creates one PGlite database, migrates it with the
 * real Drizzle migrations and dumps it to a temporary file, which goes once
 * they have run. Loading the dump is several times faster than creating and
 * migrating a database for each test. Made anew on every run, it always has
 * the migrations there are.
 */
export default async function setup(project: TestProject) {
  const folder = await mkdtemp(join(tmpdir(), "flumii-test-database-"));
  const file = join(folder, "migrated.tar");
  const client = new PGlite({ extensions: { fuzzystrmatch } });
  await migrate(drizzle({ client }), { migrationsFolder });
  // Not compressed: tests would take longer to unpack it than to read it.
  const dump = await client.dumpDataDir("none");
  await writeFile(file, Buffer.from(await dump.arrayBuffer()));
  await client.close();
  project.provide("migratedDatabase", file);
  return () => rm(folder, { recursive: true, force: true });
}
