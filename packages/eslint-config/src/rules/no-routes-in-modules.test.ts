import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noRoutesInModules } from './no-routes-in-modules.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const moduleFile = 'apps/api/src/modules/roles/role-data.ts';

function importing(source: string) {
  return `import { thing } from '${source}';\n\nexport const things = [thing];\n`;
}

function moduleImportsRoute(source: string) {
  return `A module cannot import '${source}': modules hold code routes share, so they never import routes/ (ADR-0021).`;
}

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'no-routes-in-modules',
  noRoutesInModules(repositoryRoot),
  {
    valid: [
      ['another module', importing('#src/modules/shifts/shift-data.js')],
      ['a sibling file', importing('./role-key.js')],
      ['lib', importing('#src/lib/db.js')],
      ['a folder whose name starts with routes', importing('#src/routes-extra/x.js')],
      ['a re-export of another module', `export { thing } from '#src/modules/shifts/shift-data.js';\n`],
      ['a package', importing('@rota-ready/shared')],
    ].map(([name = '', code = '']) => ({ name, filename: inRepository(moduleFile), code })),
    invalid: [
      [
        'a route through #src',
        importing('#src/routes/roles/add-role/add-role-service.js'),
        '#src/routes/roles/add-role/add-role-service.js',
      ],
      ['a route through ../', importing('../../routes/rota/rota-router.js'), '../../routes/rota/rota-router.js'],
      [
        're-exports a route',
        `export { thing } from '#src/routes/rota/rota-router.js';\n`,
        '#src/routes/rota/rota-router.js',
      ],
      [
        'dynamically imports a route',
        `export const load = () => import('#src/routes/rota/rota-router.js');\n`,
        '#src/routes/rota/rota-router.js',
      ],
    ].map(([name = '', code = '', source = '']) => ({
      name: `a module imports ${name}`,
      filename: inRepository(moduleFile),
      code,
      errors: [{ message: moduleImportsRoute(source), line: 1 }],
    })),
  },
);
