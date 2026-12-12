import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));

const COMPONENT_WITH_A_HOOK = `import { useState } from 'react';

function useOpen() {
  return useState(false);
}

export function NoteDialog() {
  const [open] = useOpen();
  return <dialog open={open} />;
}
`;
const HOOK_AS_AN_ARROW = `import { useState } from 'react';

export const useOpen = () => useState(false);
`;
const HOOK_ON_ITS_OWN = `import { useState } from 'react';

export function useOpen() {
  return useState(false);
}
`;

describe('the code-style/no-hooks-in-tsx lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe('when a feature component file defines a hook', () => {
    beforeEach(async () => {
      messages = await lint(
        COMPONENT_WITH_A_HOOK,
        'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx',
      );
    });

    it('reports it as an error that points to a .ts file', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/no-hooks-in-tsx',
          severity: 2,
          line: 3,
          message:
            "A .tsx file defines no hooks. Move useOpen into a .ts file: a private one goes in the item's folder (ADR-0018).",
        }),
      ]);
    });
  });

  describe('when an app-wide .tsx file defines a hook as an arrow function', () => {
    beforeEach(async () => {
      messages = await lint(HOOK_AS_AN_ARROW, 'apps/web/src/components/date-picker/date-picker.tsx');
    });

    it('reports it', () => {
      expect(messages.map(({ ruleId }) => ruleId)).toEqual(['code-style/no-hooks-in-tsx']);
    });
  });

  describe.each([
    ['a feature .ts file', HOOK_ON_ITS_OWN, 'apps/web/src/features/special-days/components/note-dialog/use-open.ts'],
    ['a shadcn file', HOOK_ON_ITS_OWN, 'apps/web/src/shadcn/components/ui/use-open.tsx'],
    [
      'a test file',
      COMPONENT_WITH_A_HOOK,
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
    ],
  ])('when %s defines a hook', (_case, code, filePath) => {
    beforeEach(async () => {
      messages = await lint(code, filePath);
    });

    it('reports nothing from this rule', () => {
      expect(messages.map(({ ruleId }) => ruleId)).not.toContain('code-style/no-hooks-in-tsx');
    });
  });
});
