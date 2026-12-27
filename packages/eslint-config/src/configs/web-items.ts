import { defineConfig } from 'eslint/config';
import { brickFiles, noShadcnBricksImports } from './brick-imports.ts';
import { noFeaturesImport } from './features-import.ts';

const noRoutesImport = {
  regex: '(^@/|/)routes/',
  message: 'Nothing imports from routes/. Move shared code into a feature, components/ or lib/.',
};

export const webItems = defineConfig([
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { paths: noShadcnBricksImports, patterns: [noRoutesImport] }] },
  },
  {
    files: ['apps/web/src/routes/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: noShadcnBricksImports,
          patterns: [noRoutesImport, { ...noRoutesImport, regex: '^\\.\\.?/' }],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/components/**/*.{ts,tsx}', 'apps/web/src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: noShadcnBricksImports, patterns: [noRoutesImport, noFeaturesImport] },
      ],
    },
  },
  {
    files: brickFiles,
    rules: { 'no-restricted-imports': ['error', { patterns: [noRoutesImport, noFeaturesImport] }] },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: {
      'code-style/one-class-condition': 'error',
      'code-style/no-bracketed-text-size': 'error',
      'code-style/no-bracketed-pixel-size': 'error',
    },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    rules: { 'code-style/icon-button-has-name': 'error', 'code-style/no-native-date-input': 'error' },
  },
  {
    files: ['apps/web/src/{features,routes}/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: { 'code-style/no-brick-class-name': 'error' },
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
