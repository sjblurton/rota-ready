import { defineConfig } from 'eslint/config';

export const privateFolders = defineConfig([
  {
    files: ['apps/*/src/**/*.{ts,tsx}', 'apps/*/__test__/**/*.ts', 'apps/web/e2e/**/*.ts'],
    rules: { 'code-style/private-children': 'error' },
  },
]);
