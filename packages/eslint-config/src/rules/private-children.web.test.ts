import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { privateChildren } from './private-children.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const specialDays = 'apps/web/src/features/special-days';
const form = `${specialDays}/components/special-day-form`;
const card = `${specialDays}/components/special-days-card/special-days-card.tsx`;
const rotaPage = 'apps/web/src/features/rota/components/rota-page/rota-page.tsx';

function importing(source: string) {
  return `import { child } from '${source}';

export const children = [child];
`;
}

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'private-children in the web app',
  privateChildren(repositoryRoot),
  {
    valid: (
      [
        ['the main file', './use-special-day-form', `${form}/special-day-form.tsx`],
        [
          'the main file, through @/',
          '@/features/special-days/components/special-day-form/use-special-day-form',
          `${form}/special-day-form.tsx`,
        ],
        ['a private sibling', './use-special-day-form', `${form}/note-field.tsx`],
        ['the main file, using a private item', './date-field/date-field', `${form}/special-day-form.tsx`],
        ['a private sibling, using a private item', './date-field/date-field', `${form}/use-special-day-form.ts`],
        ['a private item, reaching up', '../use-special-day-form', `${form}/date-field/date-field.tsx`],
        [
          'a private item, using another item',
          '@/features/special-days/queries/special-day-queries/special-day-queries',
          `${form}/date-field/date-field.tsx`,
        ],
        ['the main file’s test', './use-special-day-form', `${form}/special-day-form.test.tsx`],
        ['another item', '@/features/special-days/components/special-day-form/special-day-form', card],
        ['another feature', '@/features/special-days/components/special-day-form/special-day-form', rotaPage],
        [
          'an app-wide main file, using its private file',
          './calendar-footer',
          'apps/web/src/components/date-picker/date-picker.tsx',
        ],
        ['a feature, using an app-wide component', '@/components/date-picker/date-picker', rotaPage],
        ['a feature, using a shadcn component', '@/shadcn/components/ui/button', rotaPage],
        ['a feature, using cn', '@/shadcn/lib/utils', rotaPage],
        ['a feature, using a package', 'react', rotaPage],
      ] as const
    ).map(([name, source, file]) => ({
      name: `${name} imports it`,
      filename: inRepository(file),
      code: importing(source),
    })),
    invalid: [
      {
        name: 'another item in the feature imports a private file',
        filename: inRepository(card),
        code: importing('@/features/special-days/components/special-day-form/use-special-day-form'),
        errors: [
          {
            line: 1,
            message:
              "'@/features/special-days/components/special-day-form/use-special-day-form' is private to special-day-form. Only the files in special-day-form/ can import it (ADR-0018).",
          },
        ],
      },
      ...(
        [
          ['another item, through ../', '../special-day-form/use-special-day-form', card, 'special-day-form'],
          [
            'another feature',
            '@/features/special-days/components/special-day-form/use-special-day-form',
            rotaPage,
            'special-day-form',
          ],
          [
            'a route',
            '@/features/special-days/components/special-day-form/use-special-day-form',
            'apps/web/src/routes/special-days.tsx',
            'special-day-form',
          ],
          [
            'another item, reaching a private item’s main file',
            '@/features/special-days/components/special-day-form/date-field/date-field',
            card,
            'special-day-form',
          ],
          [
            'the main file, reaching into a private item',
            './date-field/date-input',
            `${form}/special-day-form.tsx`,
            'date-field',
          ],
          [
            'a private sibling, reaching into a private item',
            './date-field/date-input',
            `${form}/use-special-day-form.ts`,
            'date-field',
          ],
          [
            'another item’s test',
            '@/features/special-days/components/special-day-form/use-special-day-form',
            `${specialDays}/components/special-days-card/special-days-card.test.tsx`,
            'special-day-form',
          ],
          [
            'another app-wide component',
            '@/components/date-picker/calendar-footer',
            'apps/web/src/components/app-shell/app-shell.tsx',
            'date-picker',
          ],
          [
            'a feature, reaching into an app-wide component',
            '@/components/date-picker/calendar-footer',
            rotaPage,
            'date-picker',
          ],
          [
            'a feature, reaching into lib',
            '@/lib/api/api-fetch',
            'apps/web/src/features/rota/queries/rota-queries/rota-queries.ts',
            'api',
          ],
        ] as const
      ).map(([name, source, file, owner]) => ({
        name: `${name} imports a private file`,
        filename: inRepository(file),
        code: importing(source),
        errors: [
          { message: `'${source}' is private to ${owner}. Only the files in ${owner}/ can import it (ADR-0018).` },
        ],
      })),
      ...(
        [
          ['re-exports a private file', "export { child } from '../special-day-form/use-special-day-form';\n"],
          ['re-exports everything in a private file', "export * from '../special-day-form/use-special-day-form';\n"],
          [
            'lazily imports a private file',
            "export const child = import('../special-day-form/use-special-day-form');\n",
          ],
        ] as const
      ).map(([name, code]) => ({
        name: `another item ${name}`,
        filename: inRepository(card),
        code,
        errors: [
          {
            message:
              "'../special-day-form/use-special-day-form' is private to special-day-form. Only the files in special-day-form/ can import it (ADR-0018).",
          },
        ],
      })),
    ],
  },
);
