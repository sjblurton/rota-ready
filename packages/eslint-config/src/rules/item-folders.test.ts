import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { itemFolders } from './item-folders.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const AN_EXPORT = 'export const answer = 42;\n';
const IN_KIND_FOLDER =
  "A feature's files sit in its components/, hooks/, queries/, utils/ or schemas/ folder, each in its item's folder (ADR-0018).";

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

function itemFolder(file: string) {
  return "Every file sits in its item's folder, such as " + file + ' (ADR-0018).';
}

function noMainFile(folder: string) {
  return `The item folder ${folder}/ needs a main file named after it, ${folder}.ts or ${folder}.tsx (ADR-0018).`;
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('item-folders', itemFolders(repositoryRoot), {
  valid: (
    [
      ['a main file', 'apps/web/src/features/rota/utils/last-viewed-week/last-viewed-week.ts'],
      ['a test next to its file', 'apps/web/src/features/users/utils/auth-error-message/auth-error-message.test.ts'],
      ['a private file', 'apps/web/src/components/app-shell/api-status-alert/use-reload-on-recovery.ts'],
      ['a private item’s main file', 'apps/web/src/features/rota/utils/last-viewed-week/overlap/overlap.ts'],
      ['a main file in schemas/', 'apps/web/src/features/rota/schemas/shift-schema/shift-schema.ts'],
      ['an app-wide main file', 'apps/web/src/lib/api/api.ts'],
      ['a shadcn component', 'apps/web/src/shadcn/components/ui/button.tsx'],
      ['shadcn’s cn', 'apps/web/src/shadcn/lib/utils.ts'],
      ['a route', 'apps/web/src/routes/help.tsx'],
      ['an API file', 'apps/api/src/routes/rota/rota-router.ts'],
    ] as const
  ).map(([name, file]) => ({ name, filename: inRepository(file), code: AN_EXPORT })),
  invalid: (
    [
      [
        'a file straight in a kind folder',
        'apps/web/src/features/rota/utils/week-total.ts',
        itemFolder('utils/week-total/week-total.ts'),
      ],
      [
        'a feature file outside a kind folder',
        'apps/web/src/features/rota/dialogs/publish-dialog/publish-dialog.ts',
        IN_KIND_FOLDER,
      ],
      ['a file straight in a feature folder', 'apps/web/src/features/rota/week-total.ts', IN_KIND_FOLDER],
      [
        'a file in an item folder with no main file',
        'apps/web/src/features/rota/utils/week-total/week-total-of-shifts.ts',
        noMainFile('week-total'),
      ],
      [
        'a file straight in components/',
        'apps/web/src/components/week-total.tsx',
        itemFolder('components/week-total/week-total.tsx'),
      ],
      ['a file straight in lib/', 'apps/web/src/lib/week-total.ts', itemFolder('lib/week-total/week-total.ts')],
      [
        'a file in a private folder with no main file',
        'apps/web/src/features/rota/utils/last-viewed-week/helpers/overlap.ts',
        noMainFile('helpers'),
      ],
      [
        'a file in an app-wide item folder with no main file',
        'apps/web/src/lib/week-total/week-total-of-shifts.ts',
        noMainFile('week-total'),
      ],
      [
        'a test straight in a kind folder',
        'apps/web/src/features/rota/utils/week-total.test.ts',
        itemFolder('utils/week-total/week-total.test.ts'),
      ],
    ] as const
  ).map(([name, file, message]) => ({
    name,
    filename: inRepository(file),
    code: AN_EXPORT,
    errors: [{ message, line: 1, column: 1 }],
  })),
});
