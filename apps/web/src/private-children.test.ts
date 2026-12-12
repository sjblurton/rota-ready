import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const specialDays = 'apps/web/src/features/special-days';
const form = `${specialDays}/components/special-day-form`;

function importing(source: string) {
  return `import { child } from '${source}';

export const children = [child];
`;
}

describe('the code-style/private-children lint rule in the web app', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results
      .flatMap(({ messages: fileMessages }) => fileMessages)
      .filter(({ ruleId }) => ruleId === 'code-style/private-children');
  }

  describe('when another item in the feature imports a private file', () => {
    beforeEach(async () => {
      messages = await lint(
        importing('@/features/special-days/components/special-day-form/use-special-day-form'),
        `${specialDays}/components/special-days-card/special-days-card.tsx`,
      );
    });

    it('reports it as an error that names the item', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/private-children',
          severity: 2,
          line: 1,
          message:
            "'@/features/special-days/components/special-day-form/use-special-day-form' is private to special-day-form. Only the files in special-day-form/ can import it (ADR-0018).",
        }),
      ]);
    });
  });

  describe.each([
    [
      'another item, through ../',
      '../special-day-form/use-special-day-form',
      `${specialDays}/components/special-days-card/special-days-card.tsx`,
    ],
    [
      'another feature',
      '@/features/special-days/components/special-day-form/use-special-day-form',
      'apps/web/src/features/rota/components/rota-page/rota-page.tsx',
    ],
    [
      'a route',
      '@/features/special-days/components/special-day-form/use-special-day-form',
      'apps/web/src/routes/special-days.tsx',
    ],
    [
      'another item, reaching a private item’s main file',
      '@/features/special-days/components/special-day-form/date-field/date-field',
      `${specialDays}/components/special-days-card/special-days-card.tsx`,
    ],
    ['the main file, reaching into a private item', './date-field/date-input', `${form}/special-day-form.tsx`],
    ['a private sibling, reaching into a private item', './date-field/date-input', `${form}/use-special-day-form.ts`],
    [
      'another item’s test',
      '@/features/special-days/components/special-day-form/use-special-day-form',
      `${specialDays}/components/special-days-card/special-days-card.test.tsx`,
    ],
    [
      'another app-wide component',
      '@/components/date-picker/calendar-footer',
      'apps/web/src/components/app-shell/app-shell.tsx',
    ],
    [
      'a feature, reaching into an app-wide component',
      '@/components/date-picker/calendar-footer',
      'apps/web/src/features/rota/components/rota-page/rota-page.tsx',
    ],
    [
      'a feature, reaching into lib',
      '@/lib/api/api-fetch',
      'apps/web/src/features/rota/queries/rota-queries/rota-queries.ts',
    ],
  ])('when %s imports a private file', (_importer, source, filePath) => {
    beforeEach(async () => {
      messages = await lint(importing(source), filePath);
    });

    it('reports it', () => {
      expect(messages.map(({ ruleId }) => ruleId)).toEqual(['code-style/private-children']);
    });
  });

  describe.each([
    ['re-exports a private file', "export { child } from '../special-day-form/use-special-day-form';\n"],
    ['re-exports everything in a private file', "export * from '../special-day-form/use-special-day-form';\n"],
    ['lazily imports a private file', "export const child = import('../special-day-form/use-special-day-form');\n"],
  ])('when another item %s', (_case, code) => {
    beforeEach(async () => {
      messages = await lint(code, `${specialDays}/components/special-days-card/special-days-card.tsx`);
    });

    it('reports it', () => {
      expect(messages.map(({ ruleId }) => ruleId)).toEqual(['code-style/private-children']);
    });
  });

  describe.each([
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
    [
      'another item',
      '@/features/special-days/components/special-day-form/special-day-form',
      `${specialDays}/components/special-days-card/special-days-card.tsx`,
    ],
    [
      'another feature',
      '@/features/special-days/components/special-day-form/special-day-form',
      'apps/web/src/features/rota/components/rota-page/rota-page.tsx',
    ],
    [
      'an app-wide main file, using its private file',
      './calendar-footer',
      'apps/web/src/components/date-picker/date-picker.tsx',
    ],
    [
      'a feature, using an app-wide component',
      '@/components/date-picker/date-picker',
      'apps/web/src/features/rota/components/rota-page/rota-page.tsx',
    ],
    [
      'a feature, using a shadcn component',
      '@/shadcn/components/ui/button',
      'apps/web/src/features/rota/components/rota-page/rota-page.tsx',
    ],
    ['a feature, using cn', '@/shadcn/lib/utils', 'apps/web/src/features/rota/components/rota-page/rota-page.tsx'],
  ])('when %s imports it', (_importer, source, filePath) => {
    beforeEach(async () => {
      messages = await lint(importing(source), filePath);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
