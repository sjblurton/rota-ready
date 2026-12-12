import fs from 'node:fs';
import path from 'node:path';
import js from '@eslint/js';
import i18next from 'eslint-plugin-i18next';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const reactHooksRecommended = reactHooks.configs.flat.recommended;

const noRoutesImport = {
  regex: '(^@/|/)routes/',
  message: 'Nothing imports from routes/. Move shared code into a feature, components/ or lib/.',
};
const noFeaturesImport = {
  regex: '(^@/|/)features/',
  message: 'components/ and lib/ hold app-wide code with no glossary concept, so they cannot import from features/.',
};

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
const fixedSetValuesByField = {
  status: 'draft|published|sent|no_email|failed',
  response: 'pending|confirmed|declined',
};
const noLiteralFixedSetValue = Object.entries(fixedSetValuesByField)
  .flatMap(([field, values]) => {
    const literal = `Literal[value=/^(${values})$/]`;
    const named = `:matches(Identifier[name='${field}'], MemberExpression[property.name='${field}'], ChainExpression[expression.property.name='${field}'])`;
    const comparison = 'BinaryExpression[operator=/^[!=]==?$/]';
    return [
      `${comparison}:has(> ${named}.left) > ${literal}.right`,
      `${comparison}:has(> ${named}.right) > ${literal}.left`,
      `Property[key.name='${field}'] > ${literal}.value`,
      `Property[key.name='${field}'] > TSAsExpression.value > ${literal}`,
    ];
  })
  .map((selector) => ({
    selector,
    message:
      'Name a Rota status, Shift Response or email status by its set, not a string literal: RotaStatus.published or ShiftResponse.pending from Prisma in the API, rotaStatus.published, shiftResponse.confirmed or emailStatus.sent from @rota-ready/shared in the web.',
  }));
const errorCodeCallee = 'CallExpression[callee.name=/^(sendError|hasErrorCode|refuse)$/]';
const noLiteralErrorCode = [
  `${errorCodeCallee} > :matches(Literal, TemplateLiteral)`,
  `${errorCodeCallee} > ConditionalExpression > :matches(Literal, TemplateLiteral).consequent`,
  `${errorCodeCallee} > ConditionalExpression > :matches(Literal, TemplateLiteral).alternate`,
].map((selector) => ({
  selector,
  message: 'Name an error code as apiErrorCode.<code>, not a string literal.',
}));

const newDateOfNow = "NewExpression[callee.name='Date'][arguments.length=0]";
const dateNow = "CallExpression[callee.object.name='Date'][callee.property.name='now']";
const insideSignExpiredToken = "FunctionDeclaration[id.name='signExpiredToken'] *";
const noRealClockInTests = [
  `${newDateOfNow}:not(${insideSignExpiredToken})`,
  `${dateNow}:not(TemplateLiteral > ${dateNow}):not(${insideSignExpiredToken})`,
].map((selector) => ({
  selector,
  message:
    "Tests don't read the real clock. In API tests use the app's clock (DEFAULT_NOW, or app.setClock(...) in beforeEach); in React and shared tests pass the instant in. To wait with a deadline use performance.now(); for a unique value interpolate Date.now() straight into a string.",
}));
const testRunnerSetupOnRealTime = ['apps/api/test/global-setup.ts'];

const repoRoot = import.meta.dirname;
const webSrc = path.join(repoRoot, 'apps/web/src');
const apiSrc = path.join(repoRoot, 'apps/api/src');
const apiFeatures = path.join(apiSrc, 'features');
const apiDevSeed = path.join(apiSrc, 'dev-seed');
const featureKinds = ['components', 'hooks', 'queries', 'utils', 'schemas'];
const shadcnFiles = 'apps/web/src/shadcn/**';
const webItemScopes = [
  { root: path.join(webSrc, 'features'), hasKindFolders: true },
  { root: path.join(webSrc, 'components') },
  { root: path.join(webSrc, 'lib') },
];

function resolveImport(importer, source) {
  if (source.startsWith('./') || source.startsWith('../')) return path.resolve(path.dirname(importer), source);
  if (source.startsWith('@/')) return path.join(webSrc, source.slice(2));
  if (source.startsWith('#src/')) return path.join(apiSrc, source.slice(5));
  return null;
}

function foldersBetween(root, file) {
  const folders = path.relative(root, file).split(path.sep).slice(0, -1);
  return folders.map((_folder, index) => path.join(root, ...folders.slice(0, index + 1)));
}

function endpointFolderHolding(file) {
  if (!file.startsWith(apiFeatures + path.sep)) return null;
  const [feature, endpoint] = foldersBetween(apiFeatures, file);
  return endpoint ? { feature, endpoint } : null;
}

function isRouterOf(file, feature) {
  return path.dirname(file) === feature && file.endsWith('-router.ts');
}

function mayImportEndpoint(importer, { feature, endpoint }) {
  return (
    importer.startsWith(endpoint + path.sep) ||
    isRouterOf(importer, feature) ||
    importer.startsWith(apiDevSeed + path.sep)
  );
}

const moduleName = (file) => path.basename(file).replace(/\.tsx?$/, '');
const itemNameOf = (file) => moduleName(file).replace(/\.test$/, '');

function webPlacement(file) {
  const scope = webItemScopes.find(({ root }) => file.startsWith(root + path.sep));
  if (!scope) return null;
  const folders = foldersBetween(scope.root, file);
  const [feature, kindFolder, ...itemFolders] = folders;
  if (!scope.hasKindFolders) return { folders, itemFolders: folders };
  return { feature, kindFolder, itemFolders };
}

function itemFoldersHolding(file) {
  return webPlacement(file)?.itemFolders ?? [];
}

function isMainFileOf(file, folder) {
  return path.dirname(file) === folder && moduleName(file) === path.basename(folder);
}

function closedItemFolder(target) {
  const folders = itemFoldersHolding(target);
  const innermost = folders.at(-1);
  if (!innermost) return null;
  return isMainFileOf(target, innermost) ? (folders.at(-2) ?? null) : innermost;
}

function hasMainFile(folder, file) {
  const main = path.join(folder, path.basename(folder));
  return isMainFileOf(file, folder) || fs.existsSync(`${main}.ts`) || fs.existsSync(`${main}.tsx`);
}

function itemFolderProblem(file) {
  const placement = webPlacement(file);
  if (!placement) return null;
  const { feature, kindFolder, itemFolders } = placement;
  if (feature && !featureKinds.includes(path.basename(kindFolder ?? ''))) return { messageId: 'notInKindFolder' };
  if (itemFolders.length === 0) {
    const item = itemNameOf(file);
    const suggested = path.join(path.basename(path.dirname(file)), item, path.basename(file));
    return { messageId: 'notInItemFolder', data: { suggested } };
  }
  const folderWithoutMain = itemFolders.find((folder) => !hasMainFile(folder, file));
  return folderWithoutMain ? { messageId: 'noMainFile', data: { folder: path.basename(folderWithoutMain) } } : null;
}

const startsWithCapital = (name) => /^[A-Z]/.test(name);
const isHookName = (name) => /^use[A-Z0-9]/.test(name);
const isFunction = (node) =>
  node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression';

function namedFunctionOf(node) {
  if (node.type === 'FunctionDeclaration') return node.id && { name: node.id.name, fn: node };
  if (node.id.type !== 'Identifier') return null;
  if (isFunction(node.init)) return { name: node.id.name, fn: node.init };
  const wrapped = node.init?.type === 'CallExpression' && node.init.arguments[0];
  return isFunction(wrapped) ? { name: node.id.name, fn: wrapped } : null;
}

const codeStyle = {
  rules: {
    'no-comments': {
      meta: {
        type: 'suggestion',
        messages: {
          comment:
            'Code comments are banned (ADR-0011). Make the code say it with a name, a smaller function or a test; put the reason in the PR or docs/.',
        },
      },
      create(context) {
        return {
          Program() {
            for (const comment of context.sourceCode.getAllComments()) {
              const isTripleSlashDirective =
                comment.type === 'Line' && comment.value.startsWith('/ <reference ');
              if (!isTripleSlashDirective) context.report({ loc: comment.loc, messageId: 'comment' });
            }
          },
        };
      },
    },
    'no-native-date-input': {
      meta: {
        type: 'problem',
        messages: {
          nativeDateInput:
            "A native date or time input shows the browser's own format, not the shared format helpers. Pick a date with the date picker (components/date-picker/date-picker.tsx), and a time with a NativeSelect of times.",
        },
      },
      create(context) {
        const nativeDateTypes = new Set(['date', 'time', 'datetime-local']);
        const inputElements = new Set(['input', 'Input']);
        const literalOf = (value) => (value?.type === 'JSXExpressionContainer' ? value.expression : value);
        return {
          'JSXOpeningElement > JSXAttribute'(node) {
            const value = literalOf(node.value);
            const isNativeDateType = value?.type === 'Literal' && nativeDateTypes.has(value.value);
            const isInput = inputElements.has(node.parent.name.name);
            if (isInput && node.name.name === 'type' && isNativeDateType) {
              context.report({ node, messageId: 'nativeDateInput' });
            }
          },
        };
      },
    },
    'private-children': {
      meta: {
        type: 'problem',
        messages: {
          privateToEndpoint:
            "'{{source}}' is private to the {{endpoint}} endpoint. Only the files in {{endpoint}}/, the {{feature}} router and dev-seed/ can import it (ADR-0019).",
          privateToItem:
            "'{{source}}' is private to {{owner}}. Only the files in {{owner}}/ can import it (ADR-0018).",
        },
      },
      create(context) {
        function check(sourceNode) {
          if (sourceNode?.type !== 'Literal' || typeof sourceNode.value !== 'string') return;
          const target = resolveImport(context.filename, sourceNode.value);
          if (!target) return;
          if (target.startsWith(webSrc + path.sep)) {
            const closedItem = closedItemFolder(target);
            if (closedItem && !context.filename.startsWith(closedItem + path.sep)) {
              context.report({
                node: sourceNode,
                messageId: 'privateToItem',
                data: { source: sourceNode.value, owner: path.basename(closedItem) },
              });
            }
            return;
          }
          const endpointFolder = endpointFolderHolding(target);
          if (endpointFolder && !mayImportEndpoint(context.filename, endpointFolder)) {
            context.report({
              node: sourceNode,
              messageId: 'privateToEndpoint',
              data: {
                source: sourceNode.value,
                endpoint: path.basename(endpointFolder.endpoint),
                feature: path.basename(endpointFolder.feature),
              },
            });
          }
        }
        return {
          ImportDeclaration: (node) => check(node.source),
          ExportNamedDeclaration: (node) => check(node.source),
          ExportAllDeclaration: (node) => check(node.source),
          ImportExpression: (node) => check(node.source),
        };
      },
    },
    'item-folders': {
      meta: {
        type: 'problem',
        messages: {
          notInKindFolder:
            "A feature's files sit in its components/, hooks/, queries/, utils/ or schemas/ folder, each in its item's folder (ADR-0018).",
          notInItemFolder: 'Every file sits in its item\'s folder, such as {{suggested}} (ADR-0018).',
          noMainFile:
            "The item folder {{folder}}/ needs a main file named after it, {{folder}}.ts or {{folder}}.tsx (ADR-0018).",
        },
      },
      create(context) {
        return {
          Program(node) {
            const problem = itemFolderProblem(context.filename);
            if (problem) context.report({ node, loc: { line: 1, column: 0 }, ...problem });
          },
        };
      },
    },
    'one-component-per-file': {
      meta: {
        type: 'suggestion',
        messages: {
          secondComponent:
            "A .tsx file holds one component. Move {{name}} into its own file: a private one goes in the item's folder (ADR-0018).",
        },
      },
      create(context) {
        const candidates = new Map();
        const components = new Set();
        function register(node) {
          const named = namedFunctionOf(node);
          if (named && startsWithCapital(named.name)) candidates.set(named.fn, { name: named.name, node });
        }
        function markEnclosingComponents(node) {
          for (const ancestor of context.sourceCode.getAncestors(node)) {
            if (candidates.has(ancestor)) components.add(candidates.get(ancestor));
          }
        }
        return {
          FunctionDeclaration: register,
          VariableDeclarator: register,
          JSXElement: markEnclosingComponents,
          JSXFragment: markEnclosingComponents,
          'Program:exit'() {
            const inSourceOrder = [...components].sort((a, b) => a.node.range[0] - b.node.range[0]);
            for (const { name, node } of inSourceOrder.slice(1)) {
              context.report({ node, messageId: 'secondComponent', data: { name } });
            }
          },
        };
      },
    },
    'no-hooks-in-tsx': {
      meta: {
        type: 'suggestion',
        messages: {
          hookInTsx:
            "A .tsx file defines no hooks. Move {{name}} into a .ts file: a private one goes in the item's folder (ADR-0018).",
        },
      },
      create(context) {
        function check(node) {
          const named = namedFunctionOf(node);
          if (named && isHookName(named.name)) {
            context.report({ node, messageId: 'hookInTsx', data: { name: named.name } });
          }
        }
        return { FunctionDeclaration: check, VariableDeclarator: check };
      },
    },
    'no-try-in-services': {
      meta: {
        type: 'problem',
        messages: {
          tryInService:
            "Services don't catch: lock, check, then write, and let outside calls report their own failure (ADR-0010).",
        },
      },
      create(context) {
        return {
          TryStatement(node) {
            context.report({ node, messageId: 'tryInService' });
          },
        };
      },
    },
  },
};

export const filesLetOffOneComponentPerFile = [
  'apps/web/src/features/departments/components/departments-card/add-department-dialog/add-department-dialog.tsx',
  'apps/web/src/features/departments/components/departments-card/departments-card.tsx',
  'apps/web/src/features/opening-hours/components/usual-week-card/edit-opening-hours-dialog/edit-opening-hours-dialog.tsx',
  'apps/web/src/features/opening-hours/components/opening-periods-fields/opening-periods-fields.tsx',
  'apps/web/src/features/opening-hours/components/usual-week-card/usual-week-card.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/add-shift-dialog/add-shift-dialog.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/edit-shift-dialog/edit-shift-dialog.tsx',
  'apps/web/src/features/rota/components/rota-page/rest-warnings/rest-warnings.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-days/rota-days.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/shift-warnings/shift-warnings.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs-fields/day-shift-needs-fields.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs/shift-need-dialog/shift-need-dialog.tsx',
  'apps/web/src/features/shift-needs/components/shift-need-fields/shift-need-fields.tsx',
  'apps/web/src/features/special-days/components/special-day-dialog/special-day-dialog.tsx',
  'apps/web/src/features/special-days/components/special-days-card/special-days-card.tsx',
  'apps/web/src/features/staff-links/components/staff-link-page/upcoming-shifts/respond-to-shift/respond-to-shift.tsx',
  'apps/web/src/features/staff-links/components/shift-response-badge/shift-response-badge.tsx',
  'apps/web/src/features/staff-members/components/roles-card/manage-roles-dialog/manage-roles-dialog.tsx',
  'apps/web/src/features/staff-members/components/roles-card/roles-card.tsx',
  'apps/web/src/features/staff-members/components/staff-member-fields/staff-member-fields.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-member-sections/staff-member-hours-form/staff-member-hours-form.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-member-role-badges/staff-member-role-badges.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-table.tsx',
  'apps/web/src/features/unavailable-dates/components/unavailable-clash-list/unavailable-clash-list.tsx',
  'apps/web/src/features/unavailable-dates/components/unavailable-dates-editor/unavailable-dates-editor.tsx',
  'apps/web/src/features/unavailable-dates/components/unavailable-dates-summary/unavailable-dates-summary.tsx',
  'apps/web/src/features/unavailable-every-week/components/unavailable-every-week-editor/unavailable-every-week-editor.tsx',
];

export const filesLetOffNoHooksInTsx = [
  'apps/web/src/features/rota/components/rota-page/rest-warnings/rest-warnings.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/shift-warnings/shift-warnings.tsx',
  'apps/web/src/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs-fields/day-shift-needs-fields.tsx',
  'apps/web/src/features/shift-needs/components/day-shift-needs/shift-need-dialog/shift-need-dialog.tsx',
  'apps/web/src/features/shift-needs/components/shift-need-fields/shift-need-fields.tsx',
  'apps/web/src/features/special-days/components/special-day-dialog/special-day-dialog.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-member-hours-summary/staff-member-hours-summary.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-member-role-badges/staff-member-role-badges.tsx',
  'apps/web/src/features/staff-members/components/staff-page/staff-table/staff-member-sections/staff-member-roles-form/staff-member-roles-form.tsx',
  'apps/web/src/features/unavailable-dates/components/unavailable-dates-summary/unavailable-dates-summary.tsx',
];

function noApiLayerImport(layer) {
  return {
    regex: `-${layer}(\\.js)?$`,
    allowTypeImports: true,
    message: `This layer cannot import a ${layer} file (ADR-0010).`,
  };
}

export default defineConfig([
  globalIgnores(['**/dist', '**/routeTree.gen.ts', '**/coverage', '**/generated']),
  { linterOptions: { noInlineConfig: true } },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    ignores: [shadcnFiles],
    plugins: { 'code-style': codeStyle },
    rules: { 'code-style/no-comments': 'error' },
  },
  {
    rules: {
      'no-duplicate-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
    },
  },
  {
    files: ['apps/api/**/*.ts', 'packages/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['apps/*/src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...noLiteralErrorCode, ...noLiteralFixedSetValue] },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'apps/*/test/**/*.ts', 'apps/*/e2e/**/*.ts'],
    ignores: testRunnerSetupOnRealTime,
    rules: { 'no-restricted-syntax': ['error', ...noRealClockInTests] },
  },
  {
    files: ['apps/api/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [noCrossFolderRelativeImport] },
      ],
    },
  },
  {
    files: [
      'apps/api/src/features/**/*-router.ts',
      'apps/api/src/features/**/*-controller.ts',
      'apps/api/src/features/**/require-*.ts',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            noCrossFolderRelativeImport,
            noPrismaClientImport,
            noDbImport,
            noApiLayerImport('data'),
          ],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/features/**/*-service.ts'],
    plugins: { 'code-style': codeStyle },
    rules: {
      'code-style/no-try-in-services': 'error',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [noExpressImport],
          patterns: [
            noCrossFolderRelativeImport,
            noApiLayerImport('controller'),
            noApiLayerImport('router'),
          ],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/features/**/*-data.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [noExpressImport],
          patterns: [
            noCrossFolderRelativeImport,
            ...['service', 'controller', 'router'].map(noApiLayerImport),
          ],
        },
      ],
    },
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
              ...noFeaturesImport,
              message: 'lib/ holds infrastructure with no glossary concept, so it cannot import from features/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    ...reactHooksRecommended,
    languageOptions: { globals: globals.browser },
    rules: Object.fromEntries(
      Object.keys(reactHooksRecommended.rules).map((rule) => [rule, 'error']),
    ),
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': ['error', { patterns: [noRoutesImport] }] },
  },
  {
    files: ['apps/web/src/routes/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [noRoutesImport, { ...noRoutesImport, regex: '^\\.\\.?/' }] },
      ],
    },
  },
  {
    files: ['apps/web/src/components/**/*.{ts,tsx}', 'apps/web/src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [noRoutesImport, noFeaturesImport] }],
    },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    ignores: [shadcnFiles],
    plugins: { i18next, 'code-style': codeStyle },
    rules: {
      'code-style/no-native-date-input': 'error',
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          callees: { exclude: ['t', 'register'] },
          'jsx-attributes': {
            include: [
              'alt',
              'title',
              'placeholder',
              'label',
              'aria-label',
              'aria-description',
              'aria-placeholder',
              'aria-roledescription',
              'aria-valuetext',
            ],
          },
        },
      ],
    },
  },
  {
    files: ['apps/*/src/**/*.{ts,tsx}', 'apps/*/test/**/*.ts', 'apps/web/e2e/**/*.ts'],
    plugins: { 'code-style': codeStyle },
    rules: { 'code-style/private-children': 'error' },
  },
  {
    files: ['apps/web/src/{features,components,lib}/**/*.{ts,tsx}'],
    plugins: { 'code-style': codeStyle },
    rules: { 'code-style/item-folders': 'error' },
  },
  {
    files: ['apps/web/src/features/**/*.tsx', 'apps/web/src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx', ...filesLetOffOneComponentPerFile],
    plugins: { 'code-style': codeStyle },
    rules: { 'code-style/one-component-per-file': 'error' },
  },
  {
    files: ['apps/web/src/features/**/*.tsx', 'apps/web/src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx', ...filesLetOffNoHooksInTsx],
    plugins: { 'code-style': codeStyle },
    rules: { 'code-style/no-hooks-in-tsx': 'error' },
  },
]);
