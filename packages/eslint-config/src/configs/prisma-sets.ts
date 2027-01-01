import { defineConfig } from 'eslint/config';

const setsSharedHas = [
  'BankHolidayArea',
  'DepartmentAccessLevel',
  'ErrorKind',
  'ErrorSource',
  'MemberRole',
  'Plan',
  'RotaStatus',
  'ShiftResponse',
  'UsageKind',
];
const generatedClient = '/generated/prisma/';

function constantOf(set: string) {
  return set.charAt(0).toLowerCase() + set.slice(1);
}

const noPrismaSetCopy = [
  ...setsSharedHas.map((set) => ({
    regex: generatedClient,
    importNames: [set],
    message: `Import ${constantOf(set)}, and the type ${set}, from @rota-ready/shared, not Prisma's copy.`,
  })),
  {
    regex: generatedClient,
    importNames: ['$Enums'],
    message: "Import a fixed set from @rota-ready/shared, not from Prisma's $Enums.",
  },
];

export const prismaSets = defineConfig([
  {
    files: ['apps/api/**/*.ts'],
    ignores: ['apps/api/**/*.test.ts', 'apps/api/**/__test__/**', 'apps/api/src/lib/fixed-sets-match.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: noPrismaSetCopy }] },
  },
]);
