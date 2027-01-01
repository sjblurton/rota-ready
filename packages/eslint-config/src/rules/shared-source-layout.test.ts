import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll } from 'vitest';
import { sharedSourceLayout } from './shared-source-layout.ts';

const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-source-layout-'));
const source = 'packages/shared/src';
const codeFiles = [
  `${source}/index.ts`,
  `${source}/time/week.ts`,
  `${source}/rota/shift.ts`,
  `${source}/venue/venue.ts`,
];
for (const file of codeFiles) {
  fs.mkdirSync(path.dirname(path.join(temporaryRoot, file)), { recursive: true });
  fs.writeFileSync(path.join(temporaryRoot, file), 'export const code = 1;\n');
}
afterAll(() => {
  fs.rmSync(temporaryRoot, { recursive: true, force: true });
});

const code = 'export const file = 1;\n';
const SUBJECT_FOLDERS = 'account/, rota/, staff/, system/, time/, venue/';
const NOT_IN_SUBJECT_FOLDER = `packages/shared/src holds only index.ts. Move this file into the folder for its subject: ${SUBJECT_FOLDERS} (ADR-0025).`;
const NOT_A_SUBJECT_FOLDER = `packages/shared/src has no folders but ${SUBJECT_FOLDERS}, and none inside them. Move this file straight into the one for its subject (ADR-0025).`;
const notBesideItsFile = (destination: string) =>
  `A unit test sits beside the one file it is named for. Move this test to ${destination} (ADR-0025).`;
const namedForNoFile = (name: string) =>
  `A unit test is named for the file it tests, with its name before the first dot, and no file in packages/shared/src is called ${name}.ts. Rename this test for its file and put it beside it (ADR-0025).`;

function inRoot(file: string) {
  return path.join(temporaryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'shared-source-layout',
  sharedSourceLayout(temporaryRoot),
  {
    valid: [
      ['the entry file', `${source}/index.ts`],
      ['a code file in a subject folder', `${source}/time/week.ts`],
      ['a code file with no code beside it yet', `${source}/rota/shift-form.ts`],
      ['a unit test beside its file', `${source}/time/week.test.ts`],
      ['a unit test split by situation beside its file', `${source}/rota/shift.until-close.test.ts`],
      ['a code file in a subject folder with no file in it yet', `${source}/account/user.ts`],
      ['a file outside shared', 'packages/other/src/week.test.ts'],
    ].map(([name = '', file = '']) => ({ name, filename: inRoot(file), code })),
    invalid: [
      ['a code file directly in src', `${source}/week-extra.ts`, NOT_IN_SUBJECT_FOLDER],
      ['a test directly in src', `${source}/week.test.ts`, NOT_IN_SUBJECT_FOLDER],
      ['a unit test in the wrong folder', `${source}/rota/week.test.ts`, notBesideItsFile('src/time/week.test.ts')],
      [
        'a split unit test in the wrong folder',
        `${source}/venue/shift.until-close.test.ts`,
        notBesideItsFile('src/rota/shift.until-close.test.ts'),
      ],
      ['a test named for no file', `${source}/rota/until-close.test.ts`, namedForNoFile('until-close')],
      ['a code file in a new folder', `${source}/billing/invoice.ts`, NOT_A_SUBJECT_FOLDER],
      ['a code file in a folder inside a subject folder', `${source}/rota/forms/shift-form.ts`, NOT_A_SUBJECT_FOLDER],
      [
        'a code file in a subject name inside a subject folder',
        `${source}/rota/time/shift-form.ts`,
        NOT_A_SUBJECT_FOLDER,
      ],
      ['a test in a __test__ folder', `${source}/time/__test__/week.test.ts`, NOT_A_SUBJECT_FOLDER],
    ].map(([name = '', file = '', message = '']) => ({
      name,
      filename: inRoot(file),
      code,
      errors: [{ message, line: 1 }],
    })),
  },
);
