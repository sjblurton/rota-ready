import { fileURLToPath } from 'node:url';
import { testConfig } from '@rota-ready/vitest-config';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig(({ mode }) => ({
  test: testConfig(
    { include: ['src/**/*.ts'], exclude: ['src/**/*.test.ts', 'src/generated/**'] },
    {
      env: loadEnv(mode, repositoryRoot, ''),
      globalSetup: ['./__test__/global-setup.ts'],
      setupFiles: ['./__test__/truncate-tables.ts'],
      hookTimeout: 30_000,
    },
  ),
}));
