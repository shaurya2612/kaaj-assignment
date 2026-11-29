import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Tests read the same .env as the app (DATABASE_URL etc.).
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  test: {
    projects: [
      // The web app's components run in jsdom; its config lives with the app (apps/web/vite.config.ts).
      'apps/web/vite.config.ts',
      {
        test: {
          name: 'unit',
          include: ['apps/*/src/**/*.test.ts', 'packages/*/src/**/*.test.ts'],
          exclude: ['**/*.db.test.ts', '**/node_modules/**', 'apps/web/**'],
          environment: 'node',
        },
      },
      {
        // Integration tests against a real Postgres (`lender_match_test`). Needs `pnpm infra:up`.
        test: {
          name: 'db',
          include: ['packages/*/src/**/*.db.test.ts', 'apps/*/src/**/*.db.test.ts'],
          environment: 'node',
          globalSetup: ['packages/db/test/global-setup.ts'],
          fileParallelism: false,
        },
      },
    ],
  },
});
