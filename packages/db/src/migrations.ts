import { fileURLToPath } from "node:url";

/** The folder of Drizzle migrations, wherever the caller runs from. */
export const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));
