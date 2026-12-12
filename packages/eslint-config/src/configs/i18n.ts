import { defineConfig } from 'eslint/config';
import i18next from 'eslint-plugin-i18next';
import { shadcnFiles } from './shadcn-files.ts';

export const i18n = defineConfig([
  {
    files: ['apps/web/src/**/*.tsx'],
    ignores: [shadcnFiles],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          callees: { exclude: ['t', 'register'] },
          'jsx-attributes': {
            include: [
              'alt',
              'title',
              'placeholder',
              'label',
              'aria-label',
              'aria-description',
              'aria-placeholder',
              'aria-roledescription',
              'aria-valuetext',
            ],
          },
        },
      ],
    },
  },
]);
