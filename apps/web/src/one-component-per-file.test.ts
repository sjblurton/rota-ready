import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

const TWO_COMPONENTS = `export function NoteDialog() {
  return <NoteField />;
}

function NoteField() {
  return <textarea />;
}
`;
const TWO_COMPONENTS_AS_ARROWS = `export const NoteDialog = () => <NoteField />;

const NoteField = () => <textarea />;
`;
const ONE_COMPONENT_WITH_HELPERS = `const noteLimit = 200;

function trimmedNote(note: string) {
  return note.trim().slice(0, noteLimit);
}

export function NoteDialog({ notes }: { notes: string[] }) {
  return (
    <ul>
      {notes.map((note) => (
        <li key={note}>{trimmedNote(note)}</li>
      ))}
    </ul>
  );
}
`;

describe('the code-style/one-component-per-file lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe('when a feature file defines a second component', () => {
    beforeEach(async () => {
      messages = await lint(
        TWO_COMPONENTS,
        'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx',
      );
    });

    it('reports the second one as an error that points to the item’s folder', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/one-component-per-file',
          severity: 2,
          line: 5,
          message:
            "A .tsx file holds one component. Move NoteField into its own file: a private one goes in the item's folder (ADR-0018).",
        }),
      ]);
    });
  });

  describe.each([
    [
      'a feature file defines a second component as an arrow function',
      TWO_COMPONENTS_AS_ARROWS,
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx',
    ],
    [
      'an app-wide component file defines a second component',
      TWO_COMPONENTS,
      'apps/web/src/components/date-picker/date-picker.tsx',
    ],
  ])('when %s', (_case, code, filePath) => {
    beforeEach(async () => {
      messages = await lint(code, filePath);
    });

    it('reports it', () => {
      expect(messages.map(({ ruleId }) => ruleId)).toEqual(['code-style/one-component-per-file']);
    });
  });

  describe.each([
    [
      'a feature file defines one component, its helpers and a render callback',
      ONE_COMPONENT_WITH_HELPERS,
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx',
    ],
    ['a shadcn file defines two components', TWO_COMPONENTS, 'apps/web/src/shadcn/components/ui/dialog.tsx'],
    ['a route file defines two components', TWO_COMPONENTS, 'apps/web/src/routes/special-days.tsx'],
    [
      'a test file defines two components',
      TWO_COMPONENTS,
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
    ],
  ])('when %s', (_case, code, filePath) => {
    beforeEach(async () => {
      messages = await lint(code, filePath);
    });

    it('reports nothing from this rule', () => {
      expect(messages.map(({ ruleId }) => ruleId)).not.toContain('code-style/one-component-per-file');
    });
  });
});
