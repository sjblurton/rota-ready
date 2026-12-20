import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterAll } from 'vitest';
import { testPlacement } from './test-placement.ts';

const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'test-placement-'));
const endpoint = 'apps/api/src/routes/draftarea/draft';
const codeFiles = [
  `${endpoint}/draft-service.ts`,
  `${endpoint}/service-utils/draft-prompt.ts`,
  `${endpoint}/controller-utils/draft-response.ts`,
  'apps/api/src/routes/draftarea/draftarea-router.ts',
];
for (const file of codeFiles) {
  fs.mkdirSync(path.dirname(path.join(temporaryRoot, file)), { recursive: true });
  fs.writeFileSync(path.join(temporaryRoot, file), 'export const code = 1;\n');
}
afterAll(() => {
  fs.rmSync(temporaryRoot, { recursive: true, force: true });
});

const code = 'export const file = 1;\n';
const NOT_BESIDE_ITS_FILE = (destination: string) =>
  `A test of a whole endpoint or area lives in a __test__/ folder, and only a unit test sits beside the file it is named for. No file here has this name. Move this test to ${destination} (ADR-0024).`;
const NOT_IN_TEST_FOLDER = ({ codeFile, destination }: { codeFile: string; destination: string }) =>
  `This test is named for ${codeFile}, so it is a unit test and sits beside that file. Move it to ${destination} (ADR-0024).`;

function inRoot(file: string) {
  return path.join(temporaryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('test-placement', testPlacement(temporaryRoot), {
  valid: [
    ['an endpoint test in __test__', `${endpoint}/__test__/draft.test.ts`],
    ['a test of one situation in __test__', `${endpoint}/__test__/draft.errors-match.test.ts`],
    ['an area test in __test__', 'apps/api/src/routes/draftarea/__test__/draftarea-rules.test.ts'],
    ['a test in a folder inside __test__', `${endpoint}/__test__/cases/draft-service.test.ts`],
    ['a unit test beside its service', `${endpoint}/draft-service.test.ts`],
    ['a unit test split by situation beside its service', `${endpoint}/draft-service.until-close.test.ts`],
    ['a unit test split by situation beside its helper', `${endpoint}/service-utils/draft-prompt.caps.test.ts`],
    ['a unit test beside its service helper', `${endpoint}/service-utils/draft-prompt.test.ts`],
    ['a unit test beside its controller helper', `${endpoint}/controller-utils/draft-response.test.ts`],
    ['a unit test beside the area router', 'apps/api/src/routes/draftarea/draftarea-router.test.ts'],
    ['a code file', `${endpoint}/draft-service.ts`],
    ['a test outside routes', 'apps/api/src/lib/clock.test.ts'],
  ].map(([name = '', file = '']) => ({ name, filename: inRoot(file), code })),
  invalid: [
    [
      'an endpoint folder, named for no file',
      `${endpoint}/draft.test.ts`,
      NOT_BESIDE_ITS_FILE('routes/draftarea/draft/__test__/draft.test.ts'),
    ],
    [
      'a utils folder, named for no file',
      `${endpoint}/service-utils/draft-limit.test.ts`,
      NOT_BESIDE_ITS_FILE('routes/draftarea/draft/__test__/draft-limit.test.ts'),
    ],
    [
      'an area root, named for no file',
      'apps/api/src/routes/draftarea/draftarea-rules.test.ts',
      NOT_BESIDE_ITS_FILE('routes/draftarea/__test__/draftarea-rules.test.ts'),
    ],
    [
      '__test__, named for a service beside it',
      `${endpoint}/__test__/draft-service.test.ts`,
      NOT_IN_TEST_FOLDER({
        codeFile: 'draft-service.ts',
        destination: 'routes/draftarea/draft/draft-service.test.ts',
      }),
    ],
    [
      '__test__, named for a service beside it and split by situation',
      `${endpoint}/__test__/draft-service.until-close.test.ts`,
      NOT_IN_TEST_FOLDER({
        codeFile: 'draft-service.ts',
        destination: 'routes/draftarea/draft/draft-service.until-close.test.ts',
      }),
    ],
    [
      'an endpoint folder, split by situation and named for no file',
      `${endpoint}/draft.errors-match.test.ts`,
      NOT_BESIDE_ITS_FILE('routes/draftarea/draft/__test__/draft.errors-match.test.ts'),
    ],
    [
      '__test__, named for a service helper',
      `${endpoint}/__test__/draft-prompt.test.ts`,
      NOT_IN_TEST_FOLDER({
        codeFile: 'draft-prompt.ts',
        destination: 'routes/draftarea/draft/service-utils/draft-prompt.test.ts',
      }),
    ],
    [
      '__test__, named for a controller helper',
      `${endpoint}/__test__/draft-response.test.ts`,
      NOT_IN_TEST_FOLDER({
        codeFile: 'draft-response.ts',
        destination: 'routes/draftarea/draft/controller-utils/draft-response.test.ts',
      }),
    ],
    [
      'the area __test__, named for the router',
      'apps/api/src/routes/draftarea/__test__/draftarea-router.test.ts',
      NOT_IN_TEST_FOLDER({
        codeFile: 'draftarea-router.ts',
        destination: 'routes/draftarea/draftarea-router.test.ts',
      }),
    ],
  ].map(([name = '', file = '', message = '']) => ({
    name: `a test in ${name}`,
    filename: inRoot(file),
    code,
    errors: [{ message, line: 1 }],
  })),
});
