import { defineConfig } from 'eslint/config';

export const maxParams = defineConfig([
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    rules: {
      'max-params': ['error', { max: 3 }],
    },
  },
  {
    files: ['apps/api/src/lib/http-errors.ts', 'apps/web/**/*.{ts,tsx,mts,cts}'],
    rules: {
      'max-params': ['error', { max: 4 }],
    },
  },
]);
