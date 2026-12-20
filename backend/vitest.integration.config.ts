import { defineConfig } from 'vitest/config';

// Runs against a REAL PostgreSQL database. Use a throwaway DB: it creates (and cleans up) its own rows.
//   TEST_DATABASE_URL=postgresql://… npm run test:integration
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.int.ts'],
    testTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://skip:skip@localhost:5432/skip', // suite is skipped without TEST_DATABASE_URL
      JWT_ACCESS_SECRET: 'test_access_secret_test_access_secret_123',
      JWT_REFRESH_SECRET: 'test_refresh_secret_test_refresh_secret_123',
    },
  },
});
