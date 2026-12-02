import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    reporters: ['default', 'json'],
    outputFile: { json: 'docs/evidence/api-results.json' },
    include: ['backend/tests/**/*.test.ts'],
    environment: 'node',
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
