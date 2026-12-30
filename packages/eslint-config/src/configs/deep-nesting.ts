import { defineConfig } from 'eslint/config';

const fourFunctionsDeep = Array.from({ length: 4 }, () => ':function[body.type=BlockStatement]').join(' ');

export const noDeepNesting = [
  {
    selector: 'IfStatement > BlockStatement > IfStatement',
    message: 'No if inside an if: return early for the case that stops, or move the inner part into a named function.',
  },
  {
    selector: fourFunctionsDeep,
    message:
      'No function inside three others: move the inner part into a named function, or return early so it needs no callback.',
  },
];

export const deepNesting = defineConfig([
  {
    files: ['apps/*/scripts/**/*.ts', 'packages/*/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...noDeepNesting] },
  },
]);
