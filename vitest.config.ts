import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    reporters: ['default', 'json'],
    outputFile: { json: 'docs/evidence/unit-results.json' },
    include: ['shared/**/*.test.ts', 'frontend/src/**/*.test.tsx'],
    environment: 'jsdom',
    setupFiles: ['frontend/src/test-setup.ts'],
  },
});
