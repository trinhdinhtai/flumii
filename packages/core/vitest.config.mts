import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Each test migrates a fresh PGlite database, which can take seconds.
    testTimeout: 30_000,
  },
});
