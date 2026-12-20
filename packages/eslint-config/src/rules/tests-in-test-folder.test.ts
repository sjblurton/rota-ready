import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { testsInTestFolder } from './tests-in-test-folder.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const roles = 'apps/api/src/routes/roles';
const code = 'export const file = 1;\n';

function testOutsideTestFolder(destination: string) {
  return `An API test lives in a __test__/ folder beside the code it covers. Move this test to ${destination} (ADR-0024).`;
}

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'tests-in-test-folder',
  testsInTestFolder(repositoryRoot),
  {
    valid: [
      ['an endpoint test in __test__', `${roles}/add-role/__test__/add-role.test.ts`],
      ['an area test in __test__', `${roles}/__test__/picking-an-archived-role.test.ts`],
      ['a test in a folder inside __test__', `${roles}/add-role/__test__/cases/add-role.limits.test.ts`],
      ['a code file', `${roles}/add-role/add-role-service.ts`],
    ].map(([name = '', file = '']) => ({ name, filename: inRepository(file), code })),
    invalid: [
      ['an endpoint folder', `${roles}/add-role/add-role.test.ts`, 'routes/roles/add-role/__test__/add-role.test.ts'],
      [
        'a utils folder',
        `${roles}/add-role/service-utils/add-role-limit.test.ts`,
        'routes/roles/add-role/__test__/add-role-limit.test.ts',
      ],
      [
        'an area root',
        `${roles}/picking-an-archived-role.test.ts`,
        'routes/roles/__test__/picking-an-archived-role.test.ts',
      ],
    ].map(([name = '', file = '', destination = '']) => ({
      name: `a test in ${name}`,
      filename: inRepository(file),
      code,
      errors: [{ message: testOutsideTestFolder(destination), line: 1 }],
    })),
  },
);
