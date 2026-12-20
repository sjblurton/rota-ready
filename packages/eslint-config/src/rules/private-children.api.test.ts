import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { privateChildren } from './private-children.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const rota = 'apps/api/src/routes/rota';
const ENDPOINT_FILE = '#src/routes/rota/publish-rota/publish-rota-service.js';
const PRIVATE_TO_PUBLISH_ROTA = `'${ENDPOINT_FILE}' is private to the publish-rota endpoint. Only the files in publish-rota/, the rota router, dev-seed/ and ready-made-venue/ can import it (ADR-0019).`;

const SERVICE_UTILS_FILE = '#src/routes/rota/publish-rota/service-utils/publish-rota-emails.js';
const CONTROLLER_UTILS_FILE = '#src/routes/rota/publish-rota/controller-utils/publish-rota-response.js';
const privateToPublishRotaFile = (file: string) =>
  `'${file}' is private to the publish-rota endpoint. Only the files in publish-rota/, the rota router, dev-seed/ and ready-made-venue/ can import it (ADR-0019).`;

function importing(source: string) {
  return `import { publish } from '${source}';

export const publishers = [publish];
`;
}

function inRepository(file: string) {
  return path.join(repositoryRoot, file);
}

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run(
  'private-children in the API',
  privateChildren(repositoryRoot),
  {
    valid: (
      [
        [
          'a file in the same endpoint folder',
          importing(ENDPOINT_FILE),
          `${rota}/publish-rota/publish-rota-controller.ts`,
        ],
        ["the endpoint's own test", importing(ENDPOINT_FILE), `${rota}/publish-rota/publish-rota.emails.test.ts`],
        ["the feature's router", importing(ENDPOINT_FILE), `${rota}/rota-router.ts`],
        ['the dev seed', importing(ENDPOINT_FILE), 'apps/api/src/dev-seed/seeder/dev-seeder.ts'],
        ['the ready-made Venue', importing(ENDPOINT_FILE), 'apps/api/src/ready-made-venue/seeder.ts'],
        ['a dev seed test', importing(ENDPOINT_FILE), 'apps/api/src/dev-seed/__test__/dev-seed.weeks.test.ts'],
        [
          "the endpoint's own test in __test__",
          importing(ENDPOINT_FILE),
          `${rota}/publish-rota/__test__/publish-rota.emails.test.ts`,
        ],
        [
          'a service helper in the endpoint folder',
          importing(ENDPOINT_FILE),
          `${rota}/publish-rota/service-utils/publish-rota-emails.ts`,
        ],
        [
          'the endpoint service using its own service-utils',
          importing(SERVICE_UTILS_FILE),
          `${rota}/publish-rota/publish-rota-service.ts`,
        ],
        [
          "the endpoint's own test using its controller-utils",
          importing(CONTROLLER_UTILS_FILE),
          `${rota}/publish-rota/__test__/publish-rota.emails.test.ts`,
        ],
        [
          'a sibling in the endpoint folder through ./',
          importing('./publish-rota-service.js'),
          `${rota}/publish-rota/publish-rota-controller.ts`,
        ],
        [
          "another feature's endpoint, using a shared file at a feature root",
          importing('#src/routes/rota/rota-data.js'),
          'apps/api/src/routes/staff-links/respond-to-shift/respond-to-shift-service.ts',
        ],
      ] as const
    ).map(([name, code, file]) => ({ name, filename: inRepository(file), code })),
    invalid: [
      ...(
        [
          ['another endpoint of the feature', `${rota}/add-shift/add-shift-service.ts`],
          ['a shared file at the feature root', `${rota}/rota-week.ts`],
          ['a test at the feature root', `${rota}/rota-week-rules.test.ts`],
          ["another feature's router", 'apps/api/src/routes/staff-links/staff-link-router.ts'],
          [
            "another feature's endpoint",
            'apps/api/src/routes/staff-links/respond-to-shift/respond-to-shift-service.ts',
          ],
          ['a test helper', 'apps/api/__test__/seed.ts'],
        ] as const
      ).map(([name, file]) => ({
        name: `${name} imports a file in an endpoint's folder`,
        filename: inRepository(file),
        code: importing(ENDPOINT_FILE),
        errors: [{ message: PRIVATE_TO_PUBLISH_ROTA, line: 1 }],
      })),
      ...(
        [
          ['service-utils/', SERVICE_UTILS_FILE],
          ['controller-utils/', CONTROLLER_UTILS_FILE],
          ['a file in __test__/', '#src/routes/rota/publish-rota/__test__/publish-rota-seed.js'],
        ] as const
      ).map(([name, file]) => ({
        name: `another endpoint imports a file in ${name} of an endpoint`,
        filename: inRepository(`${rota}/add-shift/add-shift-service.ts`),
        code: importing(file),
        errors: [{ message: privateToPublishRotaFile(file), line: 1 }],
      })),
      ...(
        [
          ['re-exports', `export { publish } from '${ENDPOINT_FILE}';\n`],
          ['dynamically imports', `export const publish = () => import('${ENDPOINT_FILE}');\n`],
        ] as const
      ).map(([name, code]) => ({
        name: `another endpoint ${name} a file in an endpoint's folder`,
        filename: inRepository(`${rota}/add-shift/add-shift-service.ts`),
        code,
        errors: [{ message: PRIVATE_TO_PUBLISH_ROTA }],
      })),
    ],
  },
);
