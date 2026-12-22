import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const reactHooksRecommended = reactHooks.configs.flat.recommended;

export const reactHooksRules = defineConfig([
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    ...reactHooksRecommended,
    languageOptions: { globals: globals.browser },
    rules: Object.fromEntries(Object.keys(reactHooksRecommended.rules).map((rule) => [rule, 'error'])),
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: { 'code-style/state-updater-function': 'error' },
  },
]);
