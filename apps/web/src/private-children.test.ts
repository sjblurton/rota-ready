import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const features = 'apps/web/src/features';

function importing(source: string) {
  return `import { child } from '${source}';

export const children = [child];
`;
}

describe('the code-style/private-children lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe('when another file in the feature imports a private child', () => {
    beforeEach(async () => {
      messages = await lint(
        importing('./special-day-dialog/date-field'),
        `${features}/special-days/special-days-card.tsx`,
      );
    });

    it('reports it as an error that names the owner', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/private-children',
          severity: 2,
          line: 1,
          message:
            "'./special-day-dialog/date-field' is private to special-day-dialog. Only special-day-dialog and the files in special-day-dialog/ can import it (ADR-0017).",
        }),
      ]);
    });
  });

  describe.each([
    ['another feature', '@/features/special-days/special-day-dialog/date-field', `${features}/rota/rota-page.tsx`],
    ['a route', '@/features/special-days/special-day-dialog/date-field', 'apps/web/src/routes/special-days.tsx'],
    ['the owner, reaching a grandchild', './special-day-dialog/date-field/date-input', `${features}/special-days/special-day-dialog.tsx`],
    ['a sibling, reaching into a child folder', './date-field/date-input', `${features}/special-days/special-day-dialog/save-button.tsx`],
    ['the owner’s test', './special-day-dialog/date-field', `${features}/special-days/special-day-dialog.test.tsx`],
    ['another app-wide component', './date-picker/calendar-footer', 'apps/web/src/components/app-shell.tsx'],
    ['a feature', '@/components/date-picker/calendar-footer', `${features}/rota/rota-page.tsx`],
  ])('when %s imports a private child', (_importer, source, filePath) => {
    beforeEach(async () => {
      messages = await lint(importing(source), filePath);
    });

    it('reports it', () => {
      expect(messages.map(({ ruleId }) => ruleId)).toEqual(['code-style/private-children']);
    });
  });

  describe.each([
    ['re-exports a private child', "export { child } from './special-day-dialog/date-field';\n"],
    ['re-exports everything in a private child', "export * from './special-day-dialog/date-field';\n"],
    ['lazily imports a private child', "export const child = import('./special-day-dialog/date-field');\n"],
  ])('when another file in the feature %s', (_case, code) => {
    beforeEach(async () => {
      messages = await lint(code, `${features}/special-days/special-days-card.tsx`);
    });

    it('reports it', () => {
      expect(messages.map(({ ruleId }) => ruleId)).toEqual(['code-style/private-children']);
    });
  });

  describe.each([
    ['the owner', './special-day-dialog/date-field', `${features}/special-days/special-day-dialog.tsx`],
    ['the owner, through @/', '@/features/special-days/special-day-dialog/date-field', `${features}/special-days/special-day-dialog.tsx`],
    ['a sibling', './date-field', `${features}/special-days/special-day-dialog/save-button.tsx`],
    ['a child that owns its own folder', './date-field/date-input', `${features}/special-days/special-day-dialog/date-field.tsx`],
    ['a grandchild', '../save-button', `${features}/special-days/special-day-dialog/date-field/date-input.tsx`],
    ['a child, from its own folder', '../special-day-queries', `${features}/special-days/special-day-dialog/date-field.tsx`],
    ['the child’s own test', './date-field', `${features}/special-days/special-day-dialog/date-field.test.tsx`],
    ['an app-wide owner', './date-picker/calendar-footer', 'apps/web/src/components/date-picker.tsx'],
    ['another feature, from a feature file', '@/features/special-days/special-day-dialog', `${features}/rota/rota-page.tsx`],
    ['a feature, from a shadcn component', '@/components/ui/button', `${features}/rota/rota-page.tsx`],
  ])('when %s imports it', (_importer, source, filePath) => {
    beforeEach(async () => {
      messages = await lint(importing(source), filePath);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
