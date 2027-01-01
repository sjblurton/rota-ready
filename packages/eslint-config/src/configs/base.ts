import js from '@eslint/js';
import type { ESLint } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { shadcnFiles } from './shadcn-files.ts';

export const testFiles = ['**/*.test.{ts,tsx}', '**/__test__/**', 'apps/web/e2e/**'];
const typeErasedFiles = ['apps/api/src/contracts/endpoint.ts'];

export function base(root: string, codeStyle: ESLint.Plugin) {
  return defineConfig([
    globalIgnores([
      '**/dist',
      '**/routeTree.gen.ts',
      '**/coverage',
      '**/generated',
      '**/.vitepress/cache',
      shadcnFiles,
    ]),
    { linterOptions: { noInlineConfig: true } },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir: root },
      },
    },
    { plugins: { 'code-style': codeStyle } },
    {
      rules: {
        '@typescript-eslint/ban-ts-comment': [
          'error',
          { 'ts-ignore': true, 'ts-expect-error': 'allow-with-description', minimumDescriptionLength: 10 },
        ],
        'no-duplicate-imports': 'error',
        curly: ['error', 'all'],
        'no-console': 'error',
        '@typescript-eslint/switch-exhaustiveness-check': 'error',
        '@typescript-eslint/require-array-sort-compare': 'error',
        '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
        '@typescript-eslint/restrict-template-expressions': [
          'error',
          {
            allowAny: false,
            allowBoolean: false,
            allowNever: false,
            allowNullish: false,
            allowNumber: true,
            allowRegExp: false,
          },
        ],
        '@typescript-eslint/only-throw-error': [
          'error',
          { allow: [{ from: 'package', package: '@tanstack/router-core', name: 'Redirect' }] },
        ],
        '@typescript-eslint/no-unused-vars': [
          'error',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_',
          },
        ],
      },
    },
    {
      ignores: [...testFiles, ...typeErasedFiles],
      rules: { '@typescript-eslint/no-unsafe-type-assertion': 'error' },
    },
    {
      files: ['**/*.{js,mjs,cjs}'],
      extends: [tseslint.configs.disableTypeChecked],
    },
    {
      files: ['apps/api/**/*.ts', 'packages/**/*.ts', '*.config.{js,ts}', '.github/scripts/**/*.mjs'],
      languageOptions: { globals: globals.node },
    },
  ]);
}
