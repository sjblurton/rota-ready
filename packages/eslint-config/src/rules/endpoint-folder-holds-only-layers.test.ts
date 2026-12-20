import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { endpointFolderHoldsOnlyLayers } from './endpoint-folder-holds-only-layers.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const roles = 'apps/api/src/routes/roles';
const code = 'export const file = 1;\n';

function notALayerFile(endpoint: string) {
  return `An endpoint folder's top level holds only ${endpoint}-contract.ts, ${endpoint}-controller.ts, ${endpoint}-service.ts and ${endpoint}-data.ts. Move this file into service-utils/, controller-utils/ or data-utils/, named for the layer that uses it (ADR-0024).`;
}
const UNKNOWN_SUBFOLDER =
  'An endpoint folder has only __test__/, service-utils/, controller-utils/ and data-utils/ inside it. Move this file into one of them (ADR-0024).';

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'endpoint-folder-holds-only-layers',
  endpointFolderHoldsOnlyLayers(repositoryRoot),
  {
    valid: [
      ['the contract', `${roles}/add-role/add-role-contract.ts`],
      ['the controller', `${roles}/add-role/add-role-controller.ts`],
      ['the service', `${roles}/add-role/add-role-service.ts`],
      ['the data file', `${roles}/add-role/add-role-data.ts`],
      ['a test in __test__', `${roles}/add-role/__test__/add-role.test.ts`],
      ['a test helper in __test__', `${roles}/add-role/__test__/add-role-seed.ts`],
      ['a unit test beside its service', `${roles}/add-role/add-role-service.test.ts`],
      ['a unit test beside its helper', `${roles}/add-role/service-utils/add-role-limit.test.ts`],
      ['a service helper', `${roles}/add-role/service-utils/add-role-limit.ts`],
      ['a controller helper', `${roles}/add-role/controller-utils/add-role-response.ts`],
      ['a data helper', `${roles}/add-role/data-utils/add-role-query.ts`],
      ['the area router', `${roles}/role-router.ts`],
      ['a file in the area __test__ folder', `${roles}/__test__/picking-an-archived-role.test.ts`],
      ['a module file', 'apps/api/src/modules/roles/role-data.ts'],
    ].map(([name = '', file = '']) => ({ name, filename: inRepository(file), code })),
    invalid: [
      {
        name: 'a helper beside the main files',
        filename: inRepository(`${roles}/add-role/add-role-limit.ts`),
        code,
        errors: [{ message: notALayerFile('add-role'), line: 1 }],
      },
      {
        name: 'a main file named for another endpoint',
        filename: inRepository(`${roles}/add-role/rename-role-service.ts`),
        code,
        errors: [{ message: notALayerFile('add-role'), line: 1 }],
      },
      {
        name: 'a file called index',
        filename: inRepository(`${roles}/add-role/index.ts`),
        code,
        errors: [{ message: notALayerFile('add-role'), line: 1 }],
      },
      {
        name: 'a file in a folder that is not allowed',
        filename: inRepository(`${roles}/add-role/helpers/add-role-limit.ts`),
        code,
        errors: [{ message: UNKNOWN_SUBFOLDER, line: 1 }],
      },
    ],
  },
);
