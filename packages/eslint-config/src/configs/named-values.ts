import { defineConfig } from 'eslint/config';
import { noDeepNesting } from './deep-nesting.ts';

const fixedSetsByField = {
  status: { values: 'draft|published|sent|no_email|failed', example: 'rotaStatus.published' },
  response: { values: 'pending|confirmed|declined', example: 'shiftResponse.pending' },
  source: { values: 'browser|api|staff_link', example: 'errorSource.staff_link' },
  level: { values: 'view|edit|none', example: 'departmentAccessLevel.edit' },
  state: {
    values: 'worked|working|planned|off|unavailable|not_on_rota|no_record',
    example: 'weekendDayState.off or dayWorkedState.off',
  },
  plan: { values: 'free|pro|preview', example: 'plan.pro' },
  role: { values: 'owner|manager', example: 'memberRole.owner' },
  kind: {
    values: [
      'crash|uncaught|rejection|server_error|network',
      'page_view|event',
      'added|changed|removed',
      'bank_holiday|christmas_eve|new_years_eve',
      'shift_added|shift_edited|shift_deleted|shift_drafted|row_added|row_removed',
      'copied_last_week|published|updates_sent|changes_discarded|shifts_cleared',
    ].join('|'),
    example: 'errorKind.crash, usageKind.event, shiftUpdateKind.added or bigDayKind.bank_holiday',
  },
  closedBy: { values: 'specialDay|usualWeek', example: 'closedBy.usualWeek' },
  hours: { values: 'usual|closed|open|sameAsEveryDepartment', example: 'departmentHours.closed' },
  outcome: { values: 'done|stopped|stopped_early|failed', example: 'DraftOutcome.done' },
  event: { values: 'shift|skipped|done|stopped_early|error', example: 'draftEventName.done' },
  reason: { values: 'shift_started|person_archived|shift_clash', example: 'keptReason.shift_clash' },
  rule: { values: 'daily_rest|weekly_rest', example: 'restRule.daily_rest' },
  area: { values: 'england_and_wales|scotland|northern_ireland', example: 'bankHolidayArea.scotland' },
  feature: { values: 'draft_rota|shift_needs', example: 'feature.draft_rota' },
  notifiedBy: { values: 'owner|rota_ready', example: 'notifiedBy.owner' },
  otherShiftComes: { values: 'before|after', example: 'otherShiftComes.before' },
  days: {
    values: 'every_day|monday_to_friday|monday|tuesday|wednesday|thursday|friday|saturday|sunday',
    example: 'unavailableDays.friday',
  },
  time: { values: 'all_day|before|after|between', example: 'unavailableTime.after' },
};
const noLiteralFixedSetValue = Object.entries(fixedSetsByField).flatMap(([field, { values, example }]) => {
  const literal = `Literal[value=/^(${values})$/]`;
  const named = `:matches(Identifier[name='${field}'], MemberExpression[property.name='${field}'], ChainExpression[expression.property.name='${field}'])`;
  const comparison = 'BinaryExpression[operator=/^[!=]==?$/]';
  const message = `Name this ${field} value by its set, as in ${example}, not a string literal. Import it from @rota-ready/shared, in the API too. Only a set shared lacks comes from Prisma.`;
  return [
    `${comparison}:has(> ${named}.left) > ${literal}.right`,
    `${comparison}:has(> ${named}.right) > ${literal}.left`,
    `Property[key.name='${field}'] > ${literal}.value`,
    `Property[key.name='${field}'] > TSAsExpression.value > ${literal}`,
  ].map((selector) => ({ selector, message }));
});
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
