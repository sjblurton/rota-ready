import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { controllerInEndpointFolder } from './controller-in-endpoint-folder.ts';

const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const OUTSIDE_ENDPOINT_FOLDER =
  'A controller belongs in its endpoint folder, features/<feature>/<endpoint>/<endpoint>-controller.ts (ADR-0019).';

function inRepo(file: string) {
  return path.join(repoRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'controller-in-endpoint-folder',
  controllerInEndpointFolder(repoRoot),
  {
    valid: [
      ['a controller in its endpoint folder', 'apps/api/src/features/rota/publish/publish-controller.ts'],
      ['a controller in another feature', 'apps/api/src/features/roles/add-role/add-role-controller.ts'],
    ].map(([name = '', file = '']) => ({ name, filename: inRepo(file), code: 'export const controller = 1;\n' })),
    invalid: [
      ['a controller at its feature root', 'apps/api/src/features/rota/rota-controller.ts'],
      ['a controller beside the features', 'apps/api/src/features/rota-controller.ts'],
      ['a controller below its endpoint folder', 'apps/api/src/features/rota/publish/emails/publish-controller.ts'],
    ].map(([name = '', file = '']) => ({
      name,
      filename: inRepo(file),
      code: 'export const controller = 1;\n',
      errors: [{ message: OUTSIDE_ENDPOINT_FOLDER, line: 1 }],
    })),
  },
);
