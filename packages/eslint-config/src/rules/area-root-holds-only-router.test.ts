import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { areaRootHoldsOnlyRouter } from './area-root-holds-only-router.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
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
      ['a data file at the area root', 'apps/api/src/routes/roles/role-data.ts'],
      ['a service at the area root', 'apps/api/src/routes/venues/venue-service.ts'],
      ['a test at the area root', 'apps/api/src/routes/roles/picking-an-archived-role.test.ts'],
    ].map(([name = '', file = '']) => ({
      name,
      filename: inRepository(file),
      code: 'export const file = 1;\n',
      errors: [{ message: NOT_THE_ROUTER, line: 1 }],
    })),
  },
);
