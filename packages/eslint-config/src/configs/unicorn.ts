import unicornPlugin from 'eslint-plugin-unicorn';
import { defineConfig } from 'eslint/config';
import globals from 'globals';

const shortNamesWeKeep = ['db', 'tx', 'params', 'env', 'ref', 'props', 'req', 'res'];

const off = (rules: string[]) => Object.fromEntries(rules.map((rule) => [rule, 'off' as const]));

const clashesWithPrettier = ['unicorn/number-literal-case'];
const repeatsAnotherRule = ['unicorn/no-nested-ternary', 'unicorn/require-array-sort-compare'];
const rulesThatDoNotSuitUs = [
  'unicorn/no-array-callback-reference',
  'unicorn/no-null',
  'unicorn/no-top-level-assignment-in-function',
  'unicorn/no-unnecessary-array-flat-map',
  'unicorn/prefer-await',
  'unicorn/prefer-else-if',
  'unicorn/prefer-iterator-to-array',
  'unicorn/prefer-query-selector',
  'unicorn/prefer-set-methods',
  'unicorn/prefer-switch',
  'unicorn/prefer-ternary',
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
      'unicorn/consistent-boolean-name': ['error', { checkFunctions: 'never' }],
      'unicorn/no-barrel-files': 'error',
      'unicorn/no-non-function-verb-prefix': ['error', { ignore: ['Contract$', 'Schema$'] }],
      'unicorn/try-complexity': 'error',
      'unicorn/prefer-export-from': ['error', { checkUsedVariables: false }],
      'unicorn/prefer-smaller-scope': ['error', { checkTypeAliases: false }],
      ...off(clashesWithPrettier),
      ...off(repeatsAnotherRule),
      ...off(rulesThatDoNotSuitUs),
    },
  },
  {
    files: ['apps/web/**', 'packages/shared/**'],
    rules: off(['unicorn/prefer-group-by']),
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
]);
