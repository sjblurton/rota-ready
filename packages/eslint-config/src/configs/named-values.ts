import { defineConfig } from 'eslint/config';
import { noDeepNesting } from './deep-nesting.ts';

const fixedSetValuesByField = {
  status: 'draft|published|sent|no_email|failed',
  response: 'pending|confirmed',
};
const noLiteralFixedSetValue = Object.entries(fixedSetValuesByField)
  .flatMap(([field, values]) => {
    const literal = `Literal[value=/^(${values})$/]`;
    const named = `:matches(Identifier[name='${field}'], MemberExpression[property.name='${field}'], ChainExpression[expression.property.name='${field}'])`;
    const comparison = 'BinaryExpression[operator=/^[!=]==?$/]';
    return [
      `${comparison}:has(> ${named}.left) > ${literal}.right`,
      `${comparison}:has(> ${named}.right) > ${literal}.left`,
      `Property[key.name='${field}'] > ${literal}.value`,
      `Property[key.name='${field}'] > TSAsExpression.value > ${literal}`,
    ];
  })
  .map((selector) => ({
    selector,
    message:
      'Name a Rota status, Shift Response or email status by its set, not a string literal: RotaStatus.published or ShiftResponse.pending from Prisma in the API, rotaStatus.published, shiftResponse.confirmed or emailStatus.sent from @rota-ready/shared in the web.',
  }));
const errorCodeCallee = 'CallExpression[callee.name=/^(sendError|hasErrorCode|refuse)$/]';
const noLiteralErrorCode = [
  `${errorCodeCallee} > :matches(Literal, TemplateLiteral)`,
  `${errorCodeCallee} > ConditionalExpression > :matches(Literal, TemplateLiteral).consequent`,
  `${errorCodeCallee} > ConditionalExpression > :matches(Literal, TemplateLiteral).alternate`,
].map((selector) => ({
  selector,
  message: 'Name an error code as apiErrorCode.<code>, not a string literal.',
}));

const noApiErrorToastByHand = [
  {
    selector:
      "CallExpression[callee.object.name='toast'][callee.property.name='error']:not(FunctionDeclaration[id.name='toastApiError'] *) > CallExpression[callee.name='apiErrorMessage']",
    message:
      'Show an API error toast with toastApiError(t, error), which leaves an API that is down to the one banner (ADR-0009).',
  },
];

const noUntranslatedFieldError = [
  {
    selector:
      "ImportDeclaration[source.value='@/shadcn/components/ui/field'] > ImportSpecifier[imported.name='FieldError']",
    message:
      "Import FieldError from '@/components/field-error/field-error', which translates each message (ADR-0007). shadcn's shows the bare translation key.",
  },
];

const everyFileRules = [...noLiteralErrorCode, ...noLiteralFixedSetValue, ...noApiErrorToastByHand, ...noDeepNesting];

export const namedValues = defineConfig([
  {
    files: ['apps/*/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...everyFileRules, ...noUntranslatedFieldError],
    },
  },
  {
    files: ['apps/web/src/components/field-error/field-error.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...everyFileRules] },
  },
]);
