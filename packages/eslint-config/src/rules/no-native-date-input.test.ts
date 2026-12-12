import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noNativeDateInput } from './no-native-date-input.ts';

const USE_THE_DATE_PICKER =
  "A native date or time input shows the browser's own format, not the shared format helpers. Pick a date with the date picker (components/date-picker/date-picker.tsx), and a time with a NativeSelect of times.";

function componentWith(element: string, type: string) {
  return `export function When() {
  return (
    <${element} type=${type} />
  );
}
`;
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-native-date-input', noNativeDateInput, {
  valid: [
    { name: 'a text input', filename: 'when-field.tsx', code: componentWith('input', '"text"') },
    {
      name: 'another element with a time type',
      filename: 'when-field.tsx',
      code: componentWith('ShiftTimeLabel', '"time"'),
    },
    { name: 'an input with a dynamic type', filename: 'when-field.tsx', code: componentWith('input', '{kind}') },
    {
      name: 'a date picker',
      filename: 'when-field.tsx',
      code: 'export const When = () => <DatePicker mode="date" />;\n',
    },
  ],
  invalid: (
    [
      ['an input of type date', 'input', '"date"'],
      ['an input of type time', 'input', '"time"'],
      ['an input of type datetime-local', 'input', '"datetime-local"'],
      ['an Input of type date', 'Input', '"date"'],
      ['an input whose type is a string in braces', 'input', "{'time'}"],
    ] as const
  ).map(([name, element, type]) => ({
    name,
    filename: 'when-field.tsx',
    code: componentWith(element, type),
    errors: [{ message: USE_THE_DATE_PICKER, line: 3 }],
  })),
});
