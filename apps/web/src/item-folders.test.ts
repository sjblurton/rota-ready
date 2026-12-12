import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const AN_EXPORT = 'export const answer = 42;\n';

describe('the code-style/item-folders lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(AN_EXPORT, { filePath });
    return results
      .flatMap(({ messages: fileMessages }) => fileMessages)
      .filter(({ ruleId }) => ruleId === 'code-style/item-folders');
  }

  describe('when a file sits straight in a kind folder', () => {
    beforeEach(async () => {
      messages = await lint('apps/web/src/features/rota/utils/week-total.ts');
    });

    it('reports it as an error that shows where it goes', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          severity: 2,
          line: 1,
          message: "Every file sits in its item's folder, such as utils/week-total/week-total.ts (ADR-0018).",
        }),
      ]);
    });
  });

  describe('when a feature file sits outside a kind folder', () => {
    beforeEach(async () => {
      messages = await lint('apps/web/src/features/rota/dialogs/publish-dialog/publish-dialog.ts');
    });

    it('reports it as an error that names the kind folders', () => {
      expect(messages.map(({ message }) => message)).toEqual([
        "A feature's files sit in its components/, hooks/, queries/, utils/ or schemas/ folder, each in its item's folder (ADR-0018).",
      ]);
    });
  });

  describe('when a file sits in an item folder with no main file', () => {
    beforeEach(async () => {
      messages = await lint('apps/web/src/features/rota/utils/week-total/week-total-of-shifts.ts');
    });

    it('reports it as an error that names the main file it needs', () => {
      expect(messages.map(({ message }) => message)).toEqual([
        'The item folder week-total/ needs a main file named after it, week-total.ts or week-total.tsx (ADR-0018).',
      ]);
    });
  });

  describe.each([
    ['straight in a feature folder', 'apps/web/src/features/rota/week-total.ts'],
    ['straight in components/', 'apps/web/src/components/week-total.tsx'],
    ['straight in lib/', 'apps/web/src/lib/week-total.ts'],
    ['in a private folder with no main file', 'apps/web/src/features/rota/utils/last-viewed-week/helpers/overlap.ts'],
    ['in an app-wide item folder with no main file', 'apps/web/src/lib/week-total/week-total-of-shifts.ts'],
  ])('when a file sits %s', (_place, filePath) => {
    beforeEach(async () => {
      messages = await lint(filePath);
    });

    it('reports it', () => {
      expect(messages).toHaveLength(1);
    });
  });

  describe.each([
    ['a main file', 'apps/web/src/features/rota/utils/last-viewed-week/last-viewed-week.ts'],
    ['a test next to its file', 'apps/web/src/features/users/utils/auth-error-message/auth-error-message.test.ts'],
    ['a private file', 'apps/web/src/components/app-shell/api-status-alert/use-reload-on-recovery.ts'],
    ['a private item’s main file', 'apps/web/src/features/rota/utils/last-viewed-week/overlap/overlap.ts'],
    ['a main file in schemas/', 'apps/web/src/features/rota/schemas/shift-schema/shift-schema.ts'],
    ['an app-wide main file', 'apps/web/src/lib/api/api.ts'],
    ['a shadcn component', 'apps/web/src/shadcn/components/ui/button.tsx'],
    ['shadcn’s cn', 'apps/web/src/shadcn/lib/utils.ts'],
    ['a route', 'apps/web/src/routes/help.tsx'],
  ])('when %s is linted', (_file, filePath) => {
    beforeEach(async () => {
      messages = await lint(filePath);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
