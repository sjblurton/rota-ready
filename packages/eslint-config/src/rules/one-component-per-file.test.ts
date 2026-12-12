import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { oneComponentPerFile } from './one-component-per-file.ts';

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
const TWO_COMPONENTS_IN_A_WRAPPER = `export const NoteDialog = forwardRef(() => <NoteField />);

const NoteField = memo(function NoteField() {
  return <textarea />;
});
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
const ONE_COMPONENT_AND_A_RENDER_HELPER = `function renderNote(note: string) {
  return <li key={note}>{note}</li>;
}

export function NoteDialog({ notes }: { notes: string[] }) {
  return <ul>{notes.map(renderNote)}</ul>;
}
`;
const ONE_COMPONENT_AND_A_CAPITALISED_CONSTANT = `const Limits = { note: 200 };

export function NoteDialog() {
  return <textarea maxLength={Limits.note} />;
}
`;
const AN_UNNAMED_DEFAULT_EXPORT = `export default function () {
  return <textarea />;
}
`;

function secondComponent(name: string) {
  return `A .tsx file holds one component. Move ${name} into its own file: a private one goes in the item's folder (ADR-0018).`;
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('one-component-per-file', oneComponentPerFile, {
  valid: [
    {
      name: 'one component, its helpers and a render callback',
      filename: 'note-dialog.tsx',
      code: ONE_COMPONENT_WITH_HELPERS,
    },
    {
      name: 'one component and a render helper',
      filename: 'note-dialog.tsx',
      code: ONE_COMPONENT_AND_A_RENDER_HELPER,
    },
    {
      name: 'one component and a capitalised constant',
      filename: 'note-dialog.tsx',
      code: ONE_COMPONENT_AND_A_CAPITALISED_CONSTANT,
    },
    {
      name: 'an unnamed default export',
      filename: 'note-dialog.tsx',
      code: AN_UNNAMED_DEFAULT_EXPORT,
    },
  ],
  invalid: [
    {
      name: 'a second component',
      filename: 'note-dialog.tsx',
      code: TWO_COMPONENTS,
      errors: [{ message: secondComponent('NoteField'), line: 5 }],
    },
    {
      name: 'a second component as an arrow function',
      filename: 'note-dialog.tsx',
      code: TWO_COMPONENTS_AS_ARROWS,
      errors: [{ message: secondComponent('NoteField'), line: 3 }],
    },
    {
      name: 'a second component wrapped in a call',
      filename: 'note-dialog.tsx',
      code: TWO_COMPONENTS_IN_A_WRAPPER,
      errors: [{ message: secondComponent('NoteField'), line: 3 }],
    },
  ],
});
