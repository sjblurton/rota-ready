import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noOtherLayerUtilities } from './no-other-layer-utils.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const folder = 'apps/api/src/routes/rota/get-rota';
const SERVICE_UTILS_FILE = '#src/routes/rota/get-rota/service-utils/get-rota-shift-warnings.js';
const CONTROLLER_UTILS_FILE = '#src/routes/rota/get-rota/controller-utils/get-rota-response.js';

function message({ importerLayer, source, ownerLayer }: { importerLayer: string; source: string; ownerLayer: string }) {
  return `The ${importerLayer} layer cannot import '${source}': ${ownerLayer}-utils/ belongs to the ${ownerLayer} layer. Import only a type from it, or move the code to ${importerLayer}-utils/ (ADR-0024).`;
}

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'no-other-layer-utils',
  noOtherLayerUtilities(repositoryRoot),
  {
    valid: [
      [
        'a service using service-utils',
        `import { warn } from '${SERVICE_UTILS_FILE}';\nexport const used = warn;\n`,
        `${folder}/get-rota-service.ts`,
      ],
      [
        'service-utils using a sibling through ./',
        "import { warn } from './get-rota-limits.js';\nexport const used = warn;\n",
        `${folder}/service-utils/get-rota-shift-warnings.ts`,
      ],
      [
        'a controller using controller-utils',
        `import { respond } from '${CONTROLLER_UTILS_FILE}';\nexport const used = respond;\n`,
        `${folder}/get-rota-controller.ts`,
      ],
      [
        'controller-utils importing only a type from service-utils',
        `import type { ShiftWarning } from '${SERVICE_UTILS_FILE}';\nexport type Used = ShiftWarning;\n`,
        `${folder}/controller-utils/get-rota-response.ts`,
      ],
      [
        'a controller importing only inline types from service-utils',
        `import { type ShiftWarning } from '${SERVICE_UTILS_FILE}';\nexport type Used = ShiftWarning;\n`,
        `${folder}/get-rota-controller.ts`,
      ],
      [
        'a controller re-exporting a type from service-utils',
        `export type { ShiftWarning } from '${SERVICE_UTILS_FILE}';\n`,
        `${folder}/get-rota-controller.ts`,
      ],
      [
        'a test using any utils folder',
        `import { respond } from '${CONTROLLER_UTILS_FILE}';\nexport const used = respond;\n`,
        `${folder}/__test__/get-rota-response.test.ts`,
      ],
      [
        'a file importing a package',
        "import express from 'express';\nexport const used = express;\n",
        `${folder}/get-rota-controller.ts`,
      ],
    ].map(([name = '', code = '', file = '']) => ({ name, filename: inRepository(file), code })),
    invalid: [
      ...[
        ['a controller', 'controller', `${folder}/get-rota-controller.ts`, 'service', SERVICE_UTILS_FILE],
        ['a data file', 'data', `${folder}/get-rota-data.ts`, 'service', SERVICE_UTILS_FILE],
        [
          'controller-utils',
          'controller',
          `${folder}/controller-utils/get-rota-response.ts`,
          'service',
          SERVICE_UTILS_FILE,
        ],
        ['a service', 'service', `${folder}/get-rota-service.ts`, 'controller', CONTROLLER_UTILS_FILE],
        [
          'service-utils',
          'service',
          `${folder}/service-utils/get-rota-shift-warnings.ts`,
          'controller',
          CONTROLLER_UTILS_FILE,
        ],
      ].map(([name = '', importerLayer = '', file = '', ownerLayer = '', source = '']) => ({
        name: `${name} imports code from ${ownerLayer}-utils`,
        filename: inRepository(file),
        code: `import { used } from '${source}';\nexport const imported = used;\n`,
        errors: [{ message: message({ importerLayer, source, ownerLayer }), line: 1 }],
      })),
      {
        name: 'a controller re-exports code from service-utils',
        filename: inRepository(`${folder}/get-rota-controller.ts`),
        code: `export { used } from '${SERVICE_UTILS_FILE}';\n`,
        errors: [
          {
            message: message({ importerLayer: 'controller', source: SERVICE_UTILS_FILE, ownerLayer: 'service' }),
            line: 1,
          },
        ],
      },
      {
        name: 'a controller dynamically imports code from service-utils',
        filename: inRepository(`${folder}/get-rota-controller.ts`),
        code: `export const load = () => import('${SERVICE_UTILS_FILE}');\n`,
        errors: [
          {
            message: message({ importerLayer: 'controller', source: SERVICE_UTILS_FILE, ownerLayer: 'service' }),
            line: 1,
          },
        ],
      },
    ],
  },
);
