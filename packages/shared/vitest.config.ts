import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    reporters: [...configDefaults.reporters, 'json'],
    outputFile: { json: 'test-report.json' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
