import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    setupFiles: ["./test/setup.ts"],
    include: ["test/**/*.test.ts"],
    pool: "threads",
    poolOptions: {
      threads: {
        // Each test file gets its own worker, so module-level state
        // (e.g. the InMemorySessionStore) doesn't leak between files.
        singleThread: false,
        isolate: true,
      },
    },
    testTimeout: 10_000,
  },
});
