import { defineConfig } from 'eslint/config';
import { noFeaturesImport } from './features-import.ts';
import { shadcnFiles } from './shadcn-files.ts';

const noRoutesImport = {
  regex: '(^@/|/)routes/',
  message: 'Nothing imports from routes/. Move shared code into a feature, components/ or lib/.',
};

export const webItems = defineConfig([
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [noRoutesImport] }] },
  },
  {
    files: ['apps/web/src/routes/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [noRoutesImport, { ...noRoutesImport, regex: '^\\.\\.?/' }] }],
    },
  },
  {
    files: ['apps/web/src/components/**/*.{ts,tsx}', 'apps/web/src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [noRoutesImport, noFeaturesImport] }],
    },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    ignores: [shadcnFiles],
    rules: { 'code-style/no-native-date-input': 'error' },
  },
  {
    files: ['apps/web/src/{features,components,lib}/**/*.{ts,tsx}'],
    rules: { 'code-style/item-folders': 'error' },
  },
  {
    files: ['apps/web/src/features/**/*.tsx', 'apps/web/src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: { 'code-style/one-component-per-file': 'error' },
  },
  {
    files: ['apps/web/src/features/**/*.tsx', 'apps/web/src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: { 'code-style/no-hooks-in-tsx': 'error' },
  },
]);
