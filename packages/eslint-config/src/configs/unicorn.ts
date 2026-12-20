import unicornPlugin from 'eslint-plugin-unicorn';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import { shadcnFiles } from './shadcn-files.ts';

const shortNamesWeKeep = ['db', 'tx', 'params', 'env', 'ref', 'props', 'req', 'res'];

const rulesStillToTurnOn = [
  'no-nested-ternary',
  'unicorn/consistent-boolean-name',
  'unicorn/consistent-function-scoping',
  'unicorn/dom-node-dataset',
  'unicorn/import-style',
  'unicorn/max-nested-calls',
  'unicorn/no-array-reduce',
  'unicorn/no-array-sort',
  'unicorn/no-await-expression-member',
  'unicorn/no-await-in-promise-methods',
  'unicorn/no-computed-property-existence-check',
  'unicorn/no-declarations-before-early-exit',
  'unicorn/no-duplicate-loops',
  'unicorn/no-for-each',
  'unicorn/no-non-function-verb-prefix',
  'unicorn/no-object-as-default-parameter',
  'unicorn/no-return-array-push',
  'unicorn/no-unnecessary-parameters',
  'unicorn/no-unreadable-array-destructuring',
  'unicorn/no-unreadable-for-of-expression',
  'unicorn/no-unreadable-object-destructuring',
  'unicorn/no-unsafe-string-replacement',
  'unicorn/no-useless-recursion',
  'unicorn/prefer-code-point',
  'unicorn/prefer-continue',
  'unicorn/prefer-default-parameters',
  'unicorn/prefer-early-return',
  'unicorn/prefer-else-if',
  'unicorn/prefer-logical-operator-over-ternary',
  'unicorn/prefer-number-is-safe-integer',
  'unicorn/prefer-options-parameter',
  'unicorn/prefer-promise-with-resolvers',
  'unicorn/prefer-simple-condition-first',
  'unicorn/prefer-smaller-scope',
  'unicorn/prefer-spread',
  'unicorn/prefer-string-repeat',
  'unicorn/prefer-switch',
  'unicorn/prefer-ternary',
  'unicorn/prefer-then-catch',
  'unicorn/prefer-top-level-await',
  'unicorn/relative-url-style',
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
    ignores: [shadcnFiles],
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
  {
    ignores: ['apps/api/**'],
    rules: off(['unicorn/name-replacements']),
  },
  { rules: off(rulesStillToTurnOn) },
]);
