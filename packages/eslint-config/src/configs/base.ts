import js from '@eslint/js';
import type { ESLint } from 'eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { shadcnFiles } from './shadcn-files.ts';

export function base(codeStyle: ESLint.Plugin) {
  return defineConfig([
    globalIgnores(['**/dist', '**/routeTree.gen.ts', '**/coverage', '**/generated']),
    { linterOptions: { noInlineConfig: true } },
    js.configs.recommended,
    tseslint.configs.strict,
    { plugins: { 'code-style': codeStyle } },
    {
      ignores: [shadcnFiles],
      rules: { 'code-style/no-comments': 'error' },
    },
    {
      rules: {
        'no-duplicate-imports': 'error',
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
      files: ['apps/api/**/*.ts', 'packages/**/*.ts', '*.config.{js,ts}'],
      languageOptions: { globals: globals.node },
    },
  ]);
}
