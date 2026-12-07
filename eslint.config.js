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
            "A native date or time input shows the browser's own format, not the shared format helpers. Pick a date with the date picker (components/date-picker.tsx), and a time with a NativeSelect of times.",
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
    'thin-route-file': {
      meta: {
        type: 'problem',
        messages: {
          secondComponent:
            'A route file renders one wrapper component that passes route data to a page in its feature (ADR-0008). Move this component into a feature or components/.',
          htmlElement:
            'A route file lays nothing out itself (ADR-0008). Render a page or layout component from a feature, and put <{{name}}> inside it.',
        },
      },
      create(context) {
        const isFunction = (node) =>
          ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node.type);
        const componentsRendered = new Set();
        let routeComponent;
        const markRenderingFunction = (node) => {
          const outermostFunction = context.sourceCode.getAncestors(node).find(isFunction);
          if (outermostFunction) componentsRendered.add(outermostFunction);
        };
        const isRouteComponent = (fn) =>
          fn === routeComponent || (routeComponent?.type === 'Identifier' && fn.id?.name === routeComponent.name);
        return {
          "Property[key.name='component']"(node) {
            routeComponent = node.value;
          },
          JSXOpeningElement(node) {
            const { name } = node;
            if (name.type === 'JSXIdentifier' && /^[a-z]/.test(name.name)) {
              context.report({ node, messageId: 'htmlElement', data: { name: name.name } });
            }
            markRenderingFunction(node);
          },
          JSXOpeningFragment: markRenderingFunction,
          'Program:exit'() {
            const others = [...componentsRendered].filter((fn) => !isRouteComponent(fn));
            const allowed = others.length === componentsRendered.size ? 1 : 0;
            for (const component of others.slice(allowed)) {
              context.report({ node: component, messageId: 'secondComponent' });
            }
          },
        };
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
    ignores: ['apps/web/src/components/ui/**'],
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
    plugins: { 'code-style': codeStyle },
    rules: {
      'code-style/thin-route-file': 'error',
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
    ignores: ['apps/web/src/components/ui/**'],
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
]);
