import { testConfig } from '@rota-ready/vitest-config';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: testConfig({ include: ['src/**/*.ts'], exclude: ['src/**/*.test.ts'] }, { globals: true }),
});
