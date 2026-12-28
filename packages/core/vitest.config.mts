import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Migrates one database, which each test then starts from a copy of.
    globalSetup: ["src/testing-database.ts"],
    // Loading that copy can take seconds on a busy machine.
    testTimeout: 30_000,
  },
});
