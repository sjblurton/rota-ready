import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { areaRootHoldsOnlyRouter } from './area-root-holds-only-router.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const AT_TOP_OF_ROUTES =
  'routes/ holds only area folders. Move this file into routes/<area>/<endpoint>/, or modules/<idea>/ if routes share it, or routes/<area>/__test__/ if it is a test (ADR-0021).';
const NOT_AN_ENDPOINT_FOLDER = (folder: string) =>
  `${folder}/ is not an endpoint folder, because it holds no ${folder}-contract.ts. An area holds only its router, its endpoint folders and __test__/. Move this file into the endpoint folder that uses it, or modules/<idea>/ if routes share it, or __test__/ if it is a test. For a new endpoint, add ${folder}-contract.ts (ADR-0019, ADR-0021).`;
const NOT_THE_ROUTER =
  "An area's root under routes/ holds only its router, its endpoint folders and __test__/. Move this file to modules/<idea>/ or __test__/ (ADR-0021).";

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'area-root-holds-only-router',
  areaRootHoldsOnlyRouter(repositoryRoot),
  {
    valid: [
      ['the area router', 'apps/api/src/routes/roles/role-router.ts'],
      ['a file in an endpoint folder', 'apps/api/src/routes/roles/add-role/add-role-service.ts'],
      ['a test in the area __test__ folder', 'apps/api/src/routes/rota/__test__/rota-rows.test.ts'],
      ['a module', 'apps/api/src/modules/roles/role-data.ts'],
    ].map(([name = '', file = '']) => ({ name, filename: inRepository(file), code: 'export const file = 1;\n' })),
    invalid: [
      ['a data file at the area root', 'apps/api/src/routes/roles/role-data.ts', NOT_THE_ROUTER],
      ['a service at the area root', 'apps/api/src/routes/venues/venue-service.ts', NOT_THE_ROUTER],
      ['a test at the area root', 'apps/api/src/routes/roles/picking-an-archived-role.test.ts', NOT_THE_ROUTER],
      ['a file at the top of routes/', 'apps/api/src/routes/shared-checks.ts', AT_TOP_OF_ROUTES],
      ['a router at the top of routes/', 'apps/api/src/routes/app-router.ts', AT_TOP_OF_ROUTES],
      [
        'a file in a helpers folder',
        'apps/api/src/routes/roles/helpers/role-key.ts',
        NOT_AN_ENDPOINT_FOLDER('helpers'),
      ],
      [
        'a utils folder shared by an area',
        'apps/api/src/routes/rota/service-utils/week.ts',
        NOT_AN_ENDPOINT_FOLDER('service-utils'),
      ],
      [
        'a file named for a folder that has no contract',
        'apps/api/src/routes/roles/shared/shared-data.ts',
        NOT_AN_ENDPOINT_FOLDER('shared'),
      ],
    ].map(([name = '', file = '', message = '']) => ({
      name,
      filename: inRepository(file),
      code: 'export const file = 1;\n',
      errors: [{ message, line: 1 }],
    })),
  },
);
