import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

function componentWith(element: string, type: string) {
  return `export function When() {
  return (
    <${element} type="${type}" />
  );
}
`;
}

describe('the code-style/no-native-date-input lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe.each([
    ['input', 'date'],
    ['input', 'time'],
    ['input', 'datetime-local'],
    ['Input', 'date'],
  ])('when a feature file has an %s of type %s', (element, type) => {
    beforeEach(async () => {
      messages = await lint(
        componentWith(element, type),
        'apps/web/src/features/special-days/components/when-field/when-field.tsx',
      );
    });

    it('reports it as an error that points to the date picker', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/no-native-date-input',
          severity: 2,
          line: 3,
          message:
            "A native date or time input shows the browser's own format, not the shared format helpers. Pick a date with the date picker (components/date-picker/date-picker.tsx), and a time with a NativeSelect of times.",
        }),
      ]);
    });
  });

  describe.each([
    ['input', 'text'],
    ['ShiftTimeLabel', 'time'],
  ])('when a feature file has a %s of type %s', (element, type) => {
    beforeEach(async () => {
      messages = await lint(
        componentWith(element, type),
        'apps/web/src/features/special-days/components/when-field/when-field.tsx',
      );
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });

  describe('when a shadcn component has a native date input', () => {
    beforeEach(async () => {
      messages = await lint(componentWith('input', 'date'), 'apps/web/src/shadcn/components/ui/when-input.tsx');
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
