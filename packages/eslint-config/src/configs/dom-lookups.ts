import { defineConfig } from 'eslint/config';

const pageLookups = [
  'getElementById',
  'getElementsByClassName',
  'getElementsByTagName',
  'getElementsByName',
  'querySelector',
  'querySelectorAll',
];

const message =
  'Get the element through a ref, not by looking it up on the page: useRef for one, useElementReferences (lib/use-element-references) for several.';

export const domLookups = defineConfig([
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/main.tsx', 'apps/web/src/lib/phone-layout/phone-layout.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        ...pageLookups.map((property) => ({ object: 'document', property, message })),
      ],
    },
  },
]);
