import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { controllerInEndpointFolder } from './controller-in-endpoint-folder.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const OUTSIDE_ENDPOINT_FOLDER =
  'A controller belongs in its endpoint folder, routes/<area>/<endpoint>/<endpoint>-controller.ts (ADR-0019).';

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'controller-in-endpoint-folder',
  controllerInEndpointFolder(repositoryRoot),
  {
    valid: [
      ['a controller in its endpoint folder', 'apps/api/src/routes/rota/publish/publish-controller.ts'],
      ['a controller in another feature', 'apps/api/src/routes/roles/add-role/add-role-controller.ts'],
    ].map(([name = '', file = '']) => ({ name, filename: inRepository(file), code: 'export const controller = 1;\n' })),
    invalid: [
      ['a controller at its feature root', 'apps/api/src/routes/rota/rota-controller.ts'],
      ['a controller beside the areas', 'apps/api/src/routes/rota-controller.ts'],
      ['a controller below its endpoint folder', 'apps/api/src/routes/rota/publish/emails/publish-controller.ts'],
    ].map(([name = '', file = '']) => ({
      name,
      filename: inRepository(file),
      code: 'export const controller = 1;\n',
      errors: [{ message: OUTSIDE_ENDPOINT_FOLDER, line: 1 }],
    })),
  },
);
