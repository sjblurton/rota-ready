import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const client = '#src/generated/prisma/client.js';
const service = 'apps/api/src/routes/roles/add-role/add-role-service.ts';

type ReportsInArguments = { code: string; file?: string };

async function reportsIn({ code, file = service }: ReportsInArguments) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
  });
  const config = await eslint.calculateConfigForFile(path.join(repositoryRoot, file));
  const rule = (config as { rules: Linter.RulesRecord }).rules['no-restricted-imports'];
  return new Linter().verify(code, {
    languageOptions: { parser: tseslint.parser },
    rules: rule ? { 'no-restricted-imports': rule } : {},
  });
}

describe.each([
  ['BankHolidayArea', 'bankHolidayArea'],
  ['DepartmentAccessLevel', 'departmentAccessLevel'],
  ['ErrorKind', 'errorKind'],
  ['ErrorSource', 'errorSource'],
  ['MemberRole', 'memberRole'],
  ['Plan', 'plan'],
  ['RotaStatus', 'rotaStatus'],
  ['ShiftResponse', 'shiftResponse'],
  ['UsageKind', 'usageKind'],
])("when the API imports Prisma's %s", (set, constant) => {
  let reports: string[];

  beforeEach(async () => {
    reports = (await reportsIn({ code: `import { ${set} } from '${client}';` })).map(({ message }) => message);
  });

  it('reports it, naming what to import from shared', () => {
    const named = `Import ${constant}, and the type ${set}, from @rota-ready/shared`;
    expect(reports).toEqual([expect.stringContaining(named)]);
  });
});

describe.each([
  ['only the type', `import type { RotaStatus } from '${client}';`],
  ['a type beside a model', `import { type Shift, type RotaStatus } from '${client}';`],
  ['another name for it', `import { RotaStatus as Status } from '${client}';`],
  ['the generated enums file', "import { RotaStatus } from '#src/generated/prisma/enums.js';"],
  ['a relative path', "import { RotaStatus } from '../generated/prisma/client.js';"],
  ['a re-export', `export { RotaStatus } from '${client}';`],
  ['everything under one name', `import * as database from '${client}';`],
  ['the $Enums namespace', `import type { $Enums } from '${client}';`],
])('when the API takes %s from Prisma', (_case, code) => {
  let reports: Linter.LintMessage[];

  beforeEach(async () => {
    reports = await reportsIn({ code });
  });

  it('reports it', () => {
    expect(reports).not.toEqual([]);
  });
});

describe.each([
  ['a set only the database uses', `import { DraftOutcome, RotaHistoryKind } from '${client}';`],
  ['a model', `import type { Shift } from '${client}';`],
  ['the set from shared', "import { rotaStatus, type RotaStatus } from '@rota-ready/shared';"],
])('when the API imports %s', (_case, code) => {
  let reports: Linter.LintMessage[];

  beforeEach(async () => {
    reports = await reportsIn({ code });
  });

  it('reports nothing', () => {
    expect(reports).toEqual([]);
  });
});

describe.each([
  ['a script', 'apps/api/scripts/draft-fairness.ts', 1],
  ['the dev seed', 'apps/api/src/dev-seed/reseed.ts', 1],
  ['a test', 'apps/api/src/lib/answer-model.test.ts', 0],
  ['a test helper', 'apps/api/__test__/helpers.ts', 0],
  ['the check that compares the two', 'apps/api/src/lib/fixed-sets-match.ts', 0],
])("when %s imports Prisma's copy", (_name, file, expected) => {
  let reports: Linter.LintMessage[];

  beforeEach(async () => {
    reports = await reportsIn({ code: `import { RotaStatus } from '${client}';`, file });
  });

  it(`reports it ${expected} times`, () => {
    expect(reports).toHaveLength(expected);
  });
});
