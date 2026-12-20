import { defineConfig } from 'eslint/config';

const noPrismaClientImport = {
  regex: '/generated/prisma/',
  allowTypeImports: true,
  message: 'Routers and controllers reach the database only through a service (ADR-0010).',
};
const noDbImport = {
  regex: '/lib/db(\\.js)?$',
  allowTypeImports: true,
  message: 'Routers and controllers reach the database only through a service (ADR-0010).',
};
const noExpressImport = {
  name: 'express',
  allowTypeImports: true,
  message: 'Services and data functions know nothing about HTTP (ADR-0010).',
};
const noCrossFolderRelativeImport = {
  regex: '^\\.\\.?/[^/]+/|^\\.\\./',
  message: "Import from another folder through '#src/…' or '#test/…'. Only same-folder imports use './'.",
};

function noApiLayerImport(layer: string) {
  return {
    regex: String.raw`-${layer}(\.js)?$`,
    allowTypeImports: true,
    message: `This layer cannot import a ${layer} file (ADR-0010).`,
  };
}

const areasNotYetMoved = [
  'bank-holidays',
  'browser-errors',
  'health',
  'managers',
  'opening-hours',
  'operator',
  'rota',
  'shift-needs',
  'special-days',
  'staff-links',
  'staff-members',
  'unavailable-dates',
  'unavailable-every-week',
  'usage',
  'users',
  'venues',
];

const routesLetOff = ['get /api/openapi.json', 'get /api/docs'];

export const apiLayers = defineConfig([
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: [noCrossFolderRelativeImport] }],
    },
  },
  {
    files: ['apps/api/src/**/*.ts'],
    ignores: ['apps/api/src/**/*.test.ts'],
    rules: { 'code-style/no-direct-route': ['error', { allowedRoutes: routesLetOff }] },
  },
  {
    files: [
      'apps/api/src/routes/**/*-router.ts',
      'apps/api/src/routes/**/*-controller.ts',
      'apps/api/src/routes/**/controller-utils/**/*.ts',
      'apps/api/src/{routes,modules}/**/require-*.ts',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [noCrossFolderRelativeImport, noPrismaClientImport, noDbImport, noApiLayerImport('data')],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/routes/**/*-controller.ts'],
    rules: { 'code-style/controller-in-endpoint-folder': 'error' },
  },
  {
    files: ['apps/api/src/routes/**/*.ts'],
    rules: { 'code-style/area-root-holds-only-router': 'error' },
  },
  {
    files: ['apps/api/src/modules/**/*.ts'],
    rules: { 'code-style/no-routes-in-modules': 'error' },
  },
  {
    files: ['apps/api/src/{routes,modules}/**/*-service.ts'],
    rules: { 'code-style/no-try-in-services': 'error' },
  },
  {
    files: ['apps/api/src/{routes,modules}/**/*-service.ts', 'apps/api/src/routes/**/service-utils/**/*.ts'],
    ignores: ['apps/api/src/**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [noExpressImport],
          patterns: [noCrossFolderRelativeImport, noApiLayerImport('controller'), noApiLayerImport('router')],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/{routes,modules}/**/*-data.ts', 'apps/api/src/routes/**/data-utils/**/*.ts'],
    ignores: ['apps/api/src/**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [noExpressImport],
          patterns: [noCrossFolderRelativeImport, ...['service', 'controller', 'router'].map(noApiLayerImport)],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/routes/**/*.ts'],
    ignores: areasNotYetMoved.map((area) => `apps/api/src/routes/${area}/**`),
    rules: {
      'code-style/endpoint-folder-holds-only-layers': 'error',
      'code-style/tests-in-test-folder': 'error',
    },
  },
  {
    files: ['apps/api/src/routes/**/*.ts'],
    rules: { 'code-style/no-other-layer-utils': 'error' },
  },
  {
    files: ['apps/api/src/lib/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            noCrossFolderRelativeImport,
            {
              regex: '(^#src/|/)routes/',
              message: 'lib/ holds infrastructure with no glossary concept, so it cannot import from routes/.',
            },
          ],
        },
      ],
    },
  },
]);
