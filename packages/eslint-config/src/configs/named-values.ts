import { defineConfig } from 'eslint/config';

const fixedSetValuesByField = {
  status: 'draft|published|sent|no_email|failed',
  response: 'pending|confirmed|declined',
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

export const namedValues = defineConfig([
  {
    files: ['apps/*/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', ...noLiteralErrorCode, ...noLiteralFixedSetValue, ...noApiErrorToastByHand],
    },
  },
]);
