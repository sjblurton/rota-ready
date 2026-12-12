import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noHooksInTsx } from './no-hooks-in-tsx.ts';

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
const COMPONENT_CALLING_A_HOOK = `import { useOpen } from './use-open';

export function NoteDialog() {
  const [open] = useOpen();
  return <dialog open={open} />;
}
`;

function hookInTsx(name: string) {
  return `A .tsx file defines no hooks. Move ${name} into a .ts file: a private one goes in the item's folder (ADR-0018).`;
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-hooks-in-tsx', noHooksInTsx, {
  valid: [
    {
      name: 'a component that calls a hook from a .ts file',
      filename: 'note-dialog.tsx',
      code: COMPONENT_CALLING_A_HOOK,
    },
    {
      name: 'a function named like a hook but not one',
      filename: 'note-dialog.tsx',
      code: 'export function user() {}\n',
    },
  ],
  invalid: [
    {
      name: 'a component file that defines a hook',
      filename: 'note-dialog.tsx',
      code: COMPONENT_WITH_A_HOOK,
      errors: [{ message: hookInTsx('useOpen'), line: 3 }],
    },
    {
      name: 'a hook defined as an arrow function',
      filename: 'date-picker.tsx',
      code: HOOK_AS_AN_ARROW,
      errors: [{ message: hookInTsx('useOpen'), line: 3 }],
    },
  ],
});
