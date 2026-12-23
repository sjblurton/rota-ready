import type { Linter } from 'eslint';
import { defineConfig } from 'eslint/config';
import jsxA11yX from 'eslint-plugin-jsx-a11y-x';
import { shadcnFiles } from './shadcn-files.ts';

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

const strict = jsxA11yX.configs.strict;

function asError(setting: unknown): Linter.RuleEntry {
  if (!Array.isArray(setting)) {
    return 'error';
  }
  const options: unknown[] = setting.slice(1);
  return ['error', ...options];
}

const presetRulesAsErrors = Object.fromEntries(
  Object.entries(strict.rules).map(([rule, setting]) => [rule, asError(setting)]),
);

export const jsxA11yRules: Linter.RulesRecord = {
  ...presetRulesAsErrors,
  'jsx-a11y-x/no-autofocus': ['error', { ignoreNonDOM: true }],
  'jsx-a11y-x/no-redundant-roles': ['error', { ul: ['list'], ol: ['list'] }],
};

export const jsxA11ySettings = { 'jsx-a11y-x': { components: shadcnElements } };

const confirmationFile =
  'apps/web/src/features/managers/components/managers-card/manager-list/manager-row/remove-manager-confirmation/remove-manager-confirmation.tsx';

const datePickerFile = 'apps/web/src/components/date-picker/date-picker.tsx';

export const jsxA11y = defineConfig([
  {
    files: ['apps/web/**/*.tsx'],
    ignores: [shadcnFiles],
    ...strict,
    rules: jsxA11yRules,
    settings: jsxA11ySettings,
  },
  {
    files: [confirmationFile],
    rules: { 'jsx-a11y-x/no-autofocus': 'off' },
  },
  {
    files: [datePickerFile],
    rules: { 'jsx-a11y-x/role-supports-aria-props': 'off' },
  },
]);
