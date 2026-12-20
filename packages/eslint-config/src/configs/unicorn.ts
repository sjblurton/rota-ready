import unicornPlugin from 'eslint-plugin-unicorn';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

const shortNamesWeKeep = ['db', 'tx', 'params', 'env', 'ref', 'props', 'req', 'res'];

const rulesStillToTurnOn = [
  'unicorn/consistent-boolean-name',
  'unicorn/consistent-function-scoping',
  'unicorn/import-style',
  'unicorn/no-array-sort',
  'unicorn/no-await-expression-member',
  'unicorn/no-unnecessary-parameters',
  'unicorn/no-unsafe-string-replacement',
  'unicorn/prefer-options-parameter',
  'unicorn/prefer-smaller-scope',
  'unicorn/prefer-ternary',
  'unicorn/try-complexity',
];

const off = (rules: string[]) => Object.fromEntries(rules.map((rule) => [rule, 'off' as const]));

const clashesWithPrettier = ['unicorn/number-literal-case'];
const repeatsAnotherRule = ['unicorn/no-nested-ternary', 'unicorn/require-array-sort-compare'];
const doesNotSuitOurCode = [
  'unicorn/no-array-callback-reference',
  'unicorn/no-null',
  'unicorn/no-top-level-assignment-in-function',
  'unicorn/no-unnecessary-array-flat-map',
  'unicorn/prefer-await',
  'unicorn/prefer-iterator-to-array',
  'unicorn/prefer-query-selector',
];

export const unicorn = defineConfig([
  {
    extends: [unicornPlugin.configs.recommended],
    rules: {
      'no-nested-ternary': 'error',
      'unicorn/name-replacements': [
        'error',
        {
          checkFilenames: false,
          replacements: {
            ...Object.fromEntries(shortNamesWeKeep.map((name) => [name, false])),
            dir: { direction: false },
            docs: { documents: false },
          },
        },
      ],
      'unicorn/no-barrel-files': 'error',
      'unicorn/no-non-function-verb-prefix': ['error', { ignore: ['Contract$', 'Schema$'] }],
      'unicorn/prefer-export-from': ['error', { checkUsedVariables: false }],
      'unicorn/prefer-smaller-scope': ['error', { checkTypeAliases: false }],
      ...off(clashesWithPrettier),
      ...off(repeatsAnotherRule),
      ...off(doesNotSuitOurCode),
    },
  },
  {
    files: ['packages/shared/src/index.ts'],
    rules: off(['unicorn/no-barrel-files']),
  },
  {
    files: ['apps/api/scripts/**', 'apps/api/src/dev-seed/run-dev-seed.ts', '.claude/**/*.mjs'],
    rules: off(['unicorn/no-process-exit']),
  },
  {
    files: ['packages/eslint-config/**/*.test.ts'],
    rules: off(['unicorn/no-incorrect-template-string-interpolation']),
  },
  {
    files: ['apps/web/e2e/**'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/*.{test,e2e,shots}.{ts,tsx}', '**/__test__/**', 'apps/web/e2e/**'],
    rules: off(['unicorn/no-await-expression-member', 'unicorn/no-unnecessary-parameters']),
  },
  { rules: off(rulesStillToTurnOn) },
]);
