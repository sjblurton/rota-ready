import { defineConfig } from 'eslint/config';
import jsxA11yX from 'eslint-plugin-jsx-a11y-x';
import { shadcnFiles } from './shadcn-files.ts';

const strict = jsxA11yX.configs.strict;

export const shadcnElements = {
  Button: 'button',
  Input: 'input',
  Label: 'label',
  FieldLabel: 'label',
  Textarea: 'textarea',
  NativeSelect: 'select',
  NativeSelectOption: 'option',
  NativeSelectOptGroup: 'optgroup',
  Table: 'table',
  TableHeader: 'thead',
  TableBody: 'tbody',
  TableFooter: 'tfoot',
  TableRow: 'tr',
  TableHead: 'th',
  TableCell: 'td',
  TableCaption: 'caption',
};

const confirmationFile =
  'apps/web/src/features/managers/components/managers-card/manager-list/manager-row/remove-manager-confirmation/remove-manager-confirmation.tsx';

export const jsxA11y = defineConfig([
  {
    files: ['apps/web/**/*.tsx'],
    ignores: [shadcnFiles],
    ...strict,
    rules: {
      ...Object.fromEntries(Object.keys(strict.rules).map((rule) => [rule, 'error'])),
      'jsx-a11y-x/no-autofocus': ['error', { ignoreNonDOM: true }],
      'jsx-a11y-x/no-redundant-roles': ['error', { ul: ['list'], ol: ['list'] }],
    },
    settings: { 'jsx-a11y-x': { components: shadcnElements } },
  },
  {
    files: [confirmationFile],
    rules: { 'jsx-a11y-x/no-autofocus': 'off' },
  },
]);
