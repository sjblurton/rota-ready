import query from '@tanstack/eslint-plugin-query';
import { defineConfig } from 'eslint/config';

const queryStrict = query.configs['flat/recommended-strict'];

export const tanstackQueryRules = defineConfig(
  queryStrict.map(({ plugins, rules }) => ({
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins,
    rules: Object.fromEntries(Object.keys(rules).map((rule) => [rule, 'error'])),
  })),
);
