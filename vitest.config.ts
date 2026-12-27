import { defineConfig } from 'vitest/config';

// `-u` (npm run test:e2e:update) approves the current images as baselines.
const update = process.argv.some((arg) => arg === '-u' || arg === '--update');

export default defineConfig({
  test: {
    projects: [
      // The traffic simulations take seconds, and longer on the small machines of GitHub
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000 } },
      {
        test: {
          name: 'e2e',
          include: ['tests/e2e/**/*.test.mjs'],
          globalSetup: 'tests/e2e/support/server.mjs',
          env: { UPDATE_BASELINES: update ? '1' : '' },
          testTimeout: 30_000,
          hookTimeout: 60_000,
          // Each file runs its own software-rendered browser.
          maxWorkers: 4,
          minWorkers: 1,
        },
      },
    ],
  },
});
