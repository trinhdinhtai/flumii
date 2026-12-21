import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    passWithNoTests: true,
    // Each test migrates a fresh PGlite database, which can take seconds.
    testTimeout: 30_000,
  },
});
