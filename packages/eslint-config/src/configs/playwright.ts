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
  {
    files: ['apps/web/e2e/**/*.ts'],
    ignores: ['**/*.test.ts', '**/*.screens.ts', '**/*.shots.ts'],
    rules: { 'code-style/no-action-in-test': 'error' },
  },
  {
    files: ['apps/web/e2e/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: { 'code-style/no-week-link-click': 'error' },
  },
  {
    files: ['apps/web/e2e/**/*.ts'],
    ignores: ['apps/web/e2e/resize-window.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          property: 'setViewportSize',
          message:
            'Resize with resizeWindow (e2e/resize-window.ts). It waits for the phone or computer layout, which switches about 250 ms after the window.',
        },
      ],
    },
  },
]);
