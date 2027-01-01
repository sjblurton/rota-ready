import { defineConfig } from 'eslint/config';

export const sharedFolders = defineConfig([
  { files: ['packages/shared/src/**/*.{ts,tsx}'], rules: { 'code-style/shared-source-layout': 'error' } },
]);
