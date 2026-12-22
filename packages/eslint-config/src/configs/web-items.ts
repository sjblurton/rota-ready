import { defineConfig } from 'eslint/config';
import { noFeaturesImport } from './features-import.ts';

const noRoutesImport = {
  regex: '(^@/|/)routes/',
  message: 'Nothing imports from routes/. Move shared code into a feature, components/ or lib/.',
};

const noShadcnDialog = {
  regex: '^@/shadcn/components/ui/(alert-)?dialog$',
  message:
    'Dialogs go through FormDialog or ConfirmDialog, buttons through DialogFooter and DialogClose, in components/.',
};

export const webItems = defineConfig([
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [noRoutesImport, noShadcnDialog] }] },
  },
  {
    files: ['apps/web/src/routes/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [noRoutesImport, { ...noRoutesImport, regex: '^\\.\\.?/' }, noShadcnDialog] },
      ],
    },
  },
  {
    files: ['apps/web/src/components/**/*.{ts,tsx}', 'apps/web/src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [noRoutesImport, noFeaturesImport, noShadcnDialog] }],
    },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    rules: { 'code-style/icon-button-has-name': 'error', 'code-style/no-native-date-input': 'error' },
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
  {
    files: [
      'apps/web/src/components/form-dialog/form-dialog.tsx',
      'apps/web/src/components/confirm-dialog/confirm-dialog.tsx',
      'apps/web/src/components/dialog-footer/dialog-footer.tsx',
      'apps/web/src/components/dialog-close/dialog-close.tsx',
    ],
    rules: {
      'no-restricted-imports': ['error', { patterns: [noRoutesImport, noFeaturesImport] }],
    },
  },
]);
