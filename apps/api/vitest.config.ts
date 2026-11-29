import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { configDefaults, defineConfig } from 'vitest/config';

const repoRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => ({
  test: {
    env: loadEnv(mode, repoRoot, ''),
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/truncate-tables.ts'],
    hookTimeout: 30_000,
    reporters: [...configDefaults.reporters, 'json'],
    outputFile: { json: 'test-report.json' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/generated/**'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
}));
