import { defineConfig } from 'eslint/config';
import { testFiles } from './base.ts';

export const maxParams = defineConfig([
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    rules: {
      'max-params': ['error', { max: 3 }],
    },
  },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    ignores: testFiles,
    rules: {
      'code-style/no-swappable-parameters': 'error',
    },
  },
  {
    files: ['apps/api/src/lib/http-errors.ts'],
    rules: {
      'max-params': ['error', { max: 4 }],
    },
  },
]);
