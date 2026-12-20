import { defineConfig } from 'eslint/config';
import playwright from 'eslint-plugin-playwright';

const recommended = playwright.configs['flat/recommended'];
const everyRuleAsError = Object.fromEntries(
  Object.keys(recommended.rules ?? {}).map((name) => [name, 'error' as const]),
);

export const playwrightRules = defineConfig([
  {
    ...recommended,
    files: ['apps/web/e2e/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      ...recommended.rules,
      ...everyRuleAsError,
      'playwright/expect-expect': ['error', { assertFunctionPatterns: ['^expect[A-Z]'] }],
    },
  },
]);
