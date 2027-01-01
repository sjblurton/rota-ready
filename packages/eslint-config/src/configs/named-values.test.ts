import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));

const webFile = 'apps/web/src/lib/use-focus-on-mount/use-focus-on-mount.ts';

async function reportsIn(code: string, file = webFile) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
  });
  const config = await eslint.calculateConfigForFile(path.join(repositoryRoot, file));
  const rule = (config as { rules: Linter.RulesRecord }).rules['no-restricted-syntax'];
  return new Linter().verify(code, {
    languageOptions: { parser: tseslint.parser },
    rules: rule ? { 'no-restricted-syntax': rule } : {},
  });
}

describe.each([
  ['status', 'draft published sent no_email failed'],
  ['response', 'pending confirmed declined'],
  ['source', 'browser api staff_link'],
  ['level', 'view edit none'],
  ['state', 'worked working planned off unavailable not_on_rota no_record'],
  ['plan', 'free pro preview'],
  ['role', 'owner manager'],
  ['kind', 'crash uncaught rejection server_error network page_view event added changed removed'],
  ['kind', 'bank_holiday christmas_eve new_years_eve shift_added shift_edited shift_deleted shift_drafted'],
  ['kind', 'row_added row_removed copied_last_week published updates_sent changes_discarded shifts_cleared'],
  ['closedBy', 'specialDay usualWeek'],
  ['hours', 'usual closed open sameAsEveryDepartment'],
  ['outcome', 'done stopped stopped_early failed'],
  ['event', 'shift skipped done stopped_early error'],
  ['reason', 'shift_started person_archived shift_clash'],
  ['rule', 'daily_rest weekly_rest'],
  ['area', 'england_and_wales scotland northern_ireland'],
  ['feature', 'draft_rota shift_needs'],
  ['notifiedBy', 'owner rota_ready'],
  ['otherShiftComes', 'before after'],
  ['days', 'every_day monday_to_friday monday tuesday wednesday thursday friday saturday sunday'],
  ['time', 'all_day before after between'],
])('when a %s is written out as one of: %s', (field, values) => {
  const written = values.split(' ');
  let reports: string[];

  beforeEach(async () => {
    const lines = written.map((value, index) => `export const row${index} = { ${field}: '${value}' };`);
    reports = (await reportsIn(lines.join('\n'))).map(({ message }) => message);
  });

  it('reports each value, naming the field', () => {
    expect(reports).toEqual(written.map((): unknown => expect.stringContaining(`this ${field} value`)));
  });
});

describe.each([
  ['a comparison with the field on the left', "export const is = row.source === 'api';"],
  ['a comparison with the field on the right', "export const is = 'api' === row.source;"],
  ['a plain variable compared', "export const is = source !== 'api';"],
  ['a field read through ?. and compared with ==', "export const is = row?.source == 'api';"],
  ['a comparison with !=', "export const is = row.source != 'api';"],
  ['a value narrowed with as const', "export const where = { level: 'edit' as const };"],
])('when code has %s', (_case, code) => {
  let reports: Linter.LintMessage[];

  beforeEach(async () => {
    reports = await reportsIn(code);
  });

  it('reports it once, naming the set to use', () => {
    expect(reports.map(({ message }) => message)).toEqual([expect.stringMatching(/by its set, as in \w+\.\w+/)]);
  });
});

describe.each([
  ['the value named by its set', 'export const row = { source: errorSource.api };'],
  ['a value outside the set', "export const row = { source: 'email' };"],
  ['a value that only starts like one of the set', "export const row = { source: 'api_key' };"],
  ['a value that only ends like one of the set', "export const row = { source: 'the_api' };"],
  ['the same word under another field', "export const row = { label: 'api' };"],
  ['the value in a type', "export type Row = { source: 'api' };"],
  ['a value compared with something else', "export const is = row.label === 'api';"],
])('when code has %s', (_case, code) => {
  it('reports nothing', async () => {
    expect(await reportsIn(code)).toEqual([]);
  });
});

describe.each([
  ['an API service', 'apps/api/src/routes/roles/add-role/add-role-service.ts'],
  ['the field error, which has its own list', 'apps/web/src/components/field-error/field-error.tsx'],
])('when %s writes out a value', (_name, file) => {
  it('reports it', async () => {
    expect(await reportsIn("export const row = { source: 'api' };", file)).toHaveLength(1);
  });
});

describe('when a test writes out a value', () => {
  it('reports nothing', async () => {
    const file = 'apps/web/src/components/field-error/field-error.test.tsx';
    expect(await reportsIn("export const row = { source: 'api' };", file)).toEqual([]);
  });
});
