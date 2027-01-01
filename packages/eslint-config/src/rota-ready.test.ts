import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import query from '@tanstack/eslint-plugin-query';
import { ESLint, type Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { restrictedSyntaxCopy } from './configs/restricted-syntax-copy.ts';
import { rotaReady } from './rota-ready.ts';

const repositoryRoot = fileURLToPath(new URL('../../..', import.meta.url));
const noteDialog = 'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx';

async function rulesFor(file: string): Promise<Record<string, unknown[]>> {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
  });
  const config = await eslint.calculateConfigForFile(path.join(repositoryRoot, file));
  if (!config?.rules) {
    throw new Error(`ESLint has no config for ${file}`);
  }
  return config.rules;
}

async function rulesOnFor(file: string) {
  return Object.entries(await rulesFor(file))
    .filter(([rule, [severity]]) => rule.startsWith('code-style/') && severity === 2)
    .map(([rule]) => rule)
    .toSorted();
}

const typeCheckedRules = [
  '@typescript-eslint/no-floating-promises',
  '@typescript-eslint/no-misused-promises',
  '@typescript-eslint/no-unnecessary-condition',
  '@typescript-eslint/no-unsafe-assignment',
];

async function typeCheckedRulesOnFor(file: string) {
  const rules = await rulesFor(file);
  return typeCheckedRules.filter((rule) => rules[rule]?.[0] === 2);
}

describe('the type-checked rules rotaReady turns on', () => {
  let rulesOn: string[];

  describe.each([
    ['an API service', 'apps/api/src/routes/roles/add-role/add-role-service.ts', typeCheckedRules],
    ['a web component', noteDialog, typeCheckedRules],
    ['a shared package file', 'packages/shared/src/index.ts', typeCheckedRules],
    ['an ESLint rule', 'packages/eslint-config/src/rules/no-direct-route.ts', typeCheckedRules],
    [
      'a test, where Vitest matchers such as expect.any are typed any',
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
      typeCheckedRules.filter((rule) => rule !== '@typescript-eslint/no-unsafe-assignment'),
    ],
    ['a script outside any TypeScript project', '.github/scripts/ci-report.mjs', []],
  ])('when it lints %s', (_file, file, expectedRules) => {
    beforeEach(async () => {
      rulesOn = await typeCheckedRulesOnFor(file);
    });

    it('turns on as errors exactly the type-checked rules for that kind of file', () => {
      expect(rulesOn).toEqual(expectedRules);
    });
  });
});

describe('the code-style rules rotaReady turns on', () => {
  let rulesOn: string[];

  describe.each([
    [
      'a feature component',
      noteDialog,
      [
        'code-style/icon-button-has-name',
        'code-style/item-folders',
        'code-style/no-bracketed-pixel-size',
        'code-style/no-bracketed-text-size',
        'code-style/no-brick-class-name',
        'code-style/no-hooks-in-tsx',
        'code-style/no-native-date-input',
        'code-style/no-swappable-parameters',
        'code-style/one-class-condition',
        'code-style/one-component-per-file',
        'code-style/private-children',
        'code-style/state-updater-function',
      ],
    ],
    [
      'an app-wide component',
      'apps/web/src/components/date-picker/date-picker.tsx',
      [
        'code-style/icon-button-has-name',
        'code-style/item-folders',
        'code-style/no-bracketed-pixel-size',
        'code-style/no-bracketed-text-size',
        'code-style/no-hooks-in-tsx',
        'code-style/no-native-date-input',
        'code-style/no-swappable-parameters',
        'code-style/one-class-condition',
        'code-style/one-component-per-file',
        'code-style/private-children',
        'code-style/state-updater-function',
      ],
    ],
    [
      'a feature component test',
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
      [
        'code-style/icon-button-has-name',
        'code-style/item-folders',
        'code-style/no-bracketed-pixel-size',
        'code-style/no-bracketed-text-size',
        'code-style/no-native-date-input',
        'code-style/one-class-condition',
        'code-style/private-children',
        'code-style/state-updater-function',
      ],
    ],
    [
      'a feature .ts file',
      'apps/web/src/features/special-days/components/note-dialog/use-open.ts',
      [
        'code-style/item-folders',
        'code-style/no-bracketed-pixel-size',
        'code-style/no-bracketed-text-size',
        'code-style/no-swappable-parameters',
        'code-style/one-class-condition',
        'code-style/private-children',
        'code-style/state-updater-function',
      ],
    ],
    [
      'a route',
      'apps/web/src/routes/special-days.tsx',
      [
        'code-style/icon-button-has-name',
        'code-style/no-bracketed-pixel-size',
        'code-style/no-bracketed-text-size',
        'code-style/no-brick-class-name',
        'code-style/no-native-date-input',
        'code-style/no-swappable-parameters',
        'code-style/one-class-condition',
        'code-style/private-children',
        'code-style/state-updater-function',
      ],
    ],
    [
      'a journey file',
      'apps/web/e2e/journey-page.ts',
      ['code-style/no-week-link-click', 'code-style/private-children'],
    ],
    [
      'an API service',
      'apps/api/src/routes/roles/add-role/add-role-service.ts',
      [
        'code-style/area-root-holds-only-router',
        'code-style/endpoint-folder-holds-only-layers',
        'code-style/no-direct-route',
        'code-style/no-other-layer-utils',
        'code-style/no-swappable-parameters',
        'code-style/no-try-in-services',
        'code-style/private-children',
        'code-style/test-placement',
      ],
    ],
    [
      'an API test',
      'apps/api/src/routes/roles/add-role/__test__/add-role.test.ts',
      [
        'code-style/area-root-holds-only-router',
        'code-style/endpoint-folder-holds-only-layers',
        'code-style/no-other-layer-utils',
        'code-style/private-children',
        'code-style/test-placement',
      ],
    ],
    [
      'an API service helper',
      'apps/api/src/routes/roles/add-role/service-utils/add-role-limit.ts',
      [
        'code-style/area-root-holds-only-router',
        'code-style/endpoint-folder-holds-only-layers',
        'code-style/no-direct-route',
        'code-style/no-other-layer-utils',
        'code-style/no-swappable-parameters',
        'code-style/private-children',
        'code-style/test-placement',
      ],
    ],
    [
      'an API module file',
      'apps/api/src/modules/roles/role-data.ts',
      [
        'code-style/no-direct-route',
        'code-style/no-routes-in-modules',
        'code-style/no-swappable-parameters',
        'code-style/private-children',
        'code-style/test-placement',
      ],
    ],
    [
      'an API controller',
      'apps/api/src/routes/rota/publish/publish-controller.ts',
      [
        'code-style/area-root-holds-only-router',
        'code-style/controller-in-endpoint-folder',
        'code-style/endpoint-folder-holds-only-layers',
        'code-style/no-direct-route',
        'code-style/no-other-layer-utils',
        'code-style/no-swappable-parameters',
        'code-style/private-children',
        'code-style/test-placement',
      ],
    ],
    [
      'an API lib file',
      'apps/api/src/lib/auth.ts',
      [
        'code-style/no-direct-route',
        'code-style/no-swappable-parameters',
        'code-style/private-children',
        'code-style/test-placement',
      ],
    ],
    ['an API test helper', 'apps/api/__test__/seed.ts', ['code-style/private-children']],
    [
      'a shared package file',
      'packages/shared/src/index.ts',
      ['code-style/no-swappable-parameters', 'code-style/shared-source-layout'],
    ],
  ])('when it lints %s', (_file, file, expectedRules) => {
    beforeEach(async () => {
      rulesOn = await rulesOnFor(file);
    });

    it('turns on exactly the rules for that kind of file', () => {
      expect(rulesOn).toEqual(expectedRules);
    });
  });
});

async function tsCommentProblemsIn(comment: string) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
    overrideConfig: [tseslint.configs.disableTypeChecked, { rules: { 'code-style/no-swappable-parameters': 'off' } }],
  });
  const [result] = await eslint.lintText(`${comment}\nexport const total: number = 1;\n`, {
    filePath: path.join(repositoryRoot, 'packages/shared/src/index.ts'),
  });
  return result?.messages.filter((message) => message.ruleId === '@typescript-eslint/ban-ts-comment').length;
}

describe('the TypeScript suppression comments rotaReady allows', () => {
  let problems: number | undefined;

  describe.each([
    ['a @ts-ignore with a reason', '// @ts-ignore: the library types are wrong', 1],
    ['a @ts-expect-error without a reason', '// @ts-expect-error', 1],
    ['a @ts-expect-error with a reason', '// @ts-expect-error: the library types are wrong', 0],
  ])('when a file has %s', (_comment, comment, expectedProblems) => {
    beforeEach(async () => {
      problems = await tsCommentProblemsIn(comment);
    });

    it('reports it only if it is not allowed', () => {
      expect(problems).toBe(expectedProblems);
    });
  });
});

async function effectRulesOnFor(file: string) {
  return Object.entries(await rulesFor(file))
    .filter(([rule, [severity]]) => rule.startsWith('react-you-might-not-need-an-effect/') && severity === 2)
    .map(([rule]) => rule)
    .toSorted();
}

describe('the effect rules rotaReady turns on', () => {
  let rulesOn: string[];

  describe.each([
    ['a web component', noteDialog, 9],
    ['a web hook', 'apps/web/src/lib/use-focus-on-mount/use-focus-on-mount.ts', 9],
    ['an API service', 'apps/api/src/routes/roles/add-role/add-role-service.ts', 0],
  ])('when it lints %s', (_file, file, expectedCount) => {
    beforeEach(async () => {
      rulesOn = await effectRulesOnFor(file);
    });

    it('turns on every rule of the strict preset as an error, or none', () => {
      expect(rulesOn).toHaveLength(expectedCount);
    });
  });
});

describe('the parameter limit rotaReady sets', () => {
  describe.each([
    { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts', max: 3 },
    { kind: 'an API test', file: 'apps/api/src/routes/roles/add-role/add-role.test.ts', max: 3 },
    { kind: 'a web component', file: noteDialog, max: 3 },
    { kind: 'a shared package file', file: 'packages/shared/src/index.ts', max: 3 },
    {
      kind: 'a web test',
      file: 'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
      max: 3,
    },
    { kind: 'a web end-to-end test', file: 'apps/web/e2e/seed.ts', max: 3 },
    { kind: 'the Express error handlers', file: 'apps/api/src/lib/http-errors.ts', max: 4 },
  ])('when it lints $kind', ({ file, max }) => {
    let maxParams: unknown[];

    beforeEach(async () => {
      maxParams = (await rulesFor(file))['max-params'] ?? [];
    });

    it(`fails a function with more than ${max} parameters`, () => {
      expect(maxParams).toEqual([2, { max }]);
    });
  });
});

describe('the Playwright rules rotaReady sets', () => {
  describe.each([
    { kind: 'a web end-to-end test', file: 'apps/web/e2e/rota-days.e2e.ts', on: true },
    { kind: 'a web end-to-end helper', file: 'apps/web/e2e/journey-page.ts', on: true },
    { kind: 'an end-to-end Vitest file', file: 'apps/web/e2e/journey-coverage.test.ts', on: false },
    {
      kind: 'a web component test',
      file: 'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
      on: false,
    },
    { kind: 'an API test', file: 'apps/api/src/routes/roles/add-role/add-role.test.ts', on: false },
  ])('when it lints $kind', ({ file, on }) => {
    let waitForTimeout: unknown[];

    beforeEach(async () => {
      waitForTimeout = (await rulesFor(file))['playwright/no-wait-for-timeout'] ?? [];
    });

    it(on ? 'fails a fixed wait' : 'leaves the Playwright rules off', () => {
      expect(waitForTimeout[0]).toBe(on ? 2 : undefined);
    });
  });
});

const syntaxRules = ['no-restricted-syntax', 'nested-when/no-restricted-syntax'];

type RestrictedSyntaxMessagesInArguments = {
  file: string;
  code: string;
  suppressionsLocation?: string;
  ruleNames?: string[];
};

async function restrictedSyntaxMessagesIn({
  file,
  code,
  suppressionsLocation,
  ruleNames = syntaxRules,
}: RestrictedSyntaxMessagesInArguments) {
  const calculated = await rulesFor(file);
  const rules = Object.fromEntries(ruleNames.map((rule) => [rule, (calculated[rule] ?? 'off') as Linter.RuleEntry]));
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    applySuppressions: suppressionsLocation !== undefined,
    suppressionsLocation,
    baseConfig: {
      files: ['**/*.{ts,tsx,mjs}'],
      languageOptions: { parser: tseslint.parser },
      plugins: {
        'nested-when': restrictedSyntaxCopy,
        'no-else-if': restrictedSyntaxCopy,
        'no-fields-in-signature': restrictedSyntaxCopy,
      },
      rules,
    },
  });
  const results = await eslint.lintText(code, { filePath: path.join(repositoryRoot, file) });
  const messages = results.flatMap((result) => result.messages);
  const unparsed = messages.find(({ fatal }) => fatal);
  if (unparsed) {
    throw new Error(`ESLint could not parse the code as ${file}: ${unparsed.message}`);
  }
  return messages.map(({ message }) => message);
}

describe('the syntax rotaReady refuses in an end-to-end file', () => {
  const file = 'apps/web/e2e/seed.ts';

  describe.each([
    {
      problem: 'an element found by the one before it',
      code: "page.locator('xpath=preceding-sibling::*[1]');\n",
      says: /element beside it/,
    },
    {
      problem: 'an element found by the one after it',
      code: "page.locator('xpath=following-sibling::span');\n",
      says: /element beside it/,
    },
    {
      problem: 'a neighbour in a template',
      code: 'page.locator(`xpath=following-sibling::*[${position}]`);\n',
      says: /element beside it/,
    },
    { problem: 'a read of the real clock', code: 'export const now = new Date();\n', says: /real clock/ },
  ])('when it lints $problem', ({ code, says }) => {
    let failures: string[];

    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code });
    });

    it('fails it once', () => {
      expect(failures).toEqual([expect.stringMatching(says)]);
    });
  });

  describe('when it lints an element found by the card around it', () => {
    let failures: string[];

    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code: "page.locator('xpath=ancestor::div[1]');\n" });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });
});

describe.each([
  { kind: 'a web component', file: noteDialog },
  { kind: 'an API test', file: 'apps/api/src/routes/roles/add-role/add-role.test.ts' },
  { kind: 'a script', file: '.github/scripts/check-docs.mjs' },
])('the branches rotaReady refuses in $kind', ({ file }) => {
  const ruleNames = ['no-else-if/no-restricted-syntax', 'no-lonely-if'];

  describe.each([
    { problem: 'an else if', code: 'if (a) {\n  b();\n} else if (c) {\n  d();\n}\n', says: /No else if/ },
    {
      problem: 'an else if split by a comment',
      code: 'if (a) {\n  b();\n} else /* then */\nif (c) {\n  d();\n}\n',
      says: /No else if/,
    },
    {
      problem: 'an if alone in an else block',
      code: 'if (a) {\n  b();\n} else {\n  if (c) {\n    d();\n  }\n}\n',
      says: /only statement/,
    },
  ])('when it lints $problem', ({ code, says }) => {
    let failures: string[];

    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code, ruleNames });
    });

    it('fails it once', () => {
      expect(failures).toEqual([expect.stringMatching(says)]);
    });
  });

  describe.each([
    { shape: 'a plain else', code: 'if (a) {\n  b();\n} else {\n  d();\n}\n' },
    {
      shape: 'an if after another line in an else block, which review checks',
      code: 'if (a) {\n  b();\n} else {\n  d();\n  if (c) {\n    d();\n  }\n}\n',
    },
  ])('when it lints $shape', ({ code }) => {
    let failures: string[];

    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code, ruleNames });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });
});

describe.each([
  { kind: 'a web component', file: noteDialog },
  { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts' },
  { kind: 'a shared package file', file: 'packages/shared/src/index.ts' },
])('the fields typed in a signature that rotaReady refuses in $kind', ({ file }) => {
  const ruleNames = ['no-fields-in-signature/no-restricted-syntax'];

  describe.each([
    { problem: 'two fields', code: 'function at({ x, y }: { x: number; y: number }) {}\n' },
    { problem: 'three fields', code: 'function at({ x, y, z }: { x: number; y: number; z: number }) {}\n' },
    { problem: 'an arrow function', code: 'export const at = ({ x, y }: { x: number; y: number }) => x + y;\n' },
    { problem: 'a parameter with a default', code: 'function at({ x, y }: { x?: number; y?: number } = {}) {}\n' },
    { problem: 'fields added to a named type', code: 'function at(point: Base & { x: number; y: number }) {}\n' },
    { problem: 'a list of them', code: 'function at(points: { x: number; y: number }[]) {}\n' },
    {
      problem: 'the value a callback is given',
      code: 'function at(move: (point: { x: number; y: number }) => void) {}\n',
    },
    {
      problem: 'a constructor property',
      code: 'class Map { constructor(readonly at: { x: number; y: number }) {} }\n',
    },
  ])('when it lints $problem', ({ code }) => {
    let failures: string[];

    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code, ruleNames });
    });

    it('fails it once', () => {
      expect(failures).toEqual([expect.stringMatching(/named type above the function/)]);
    });
  });

  describe.each([
    { shape: 'one field', code: 'function at({ x }: { x: number }) {}\n' },
    { shape: 'a named type', code: 'function at({ x, y }: Point) {}\n' },
    { shape: 'two fields it returns', code: 'function at(): { x: number; y: number } {\n  return origin;\n}\n' },
    {
      shape: 'a method of an interface, which review checks',
      code: 'interface Map {\n  at(point: { x: number; y: number }): void;\n}\n',
    },
    {
      shape: 'a function type, which review checks',
      code: 'type At = (point: { x: number; y: number }) => void;\n',
    },
  ])('when it lints $shape', ({ code }) => {
    let failures: string[];

    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code, ruleNames });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });
});

describe.each([
  { kind: 'an API test', file: 'apps/api/src/routes/roles/add-role/add-role.test.ts' },
  { kind: 'a journey file', file: 'apps/web/e2e/journey-page.ts' },
])('the fields typed in a signature in $kind', ({ file }) => {
  let failures: string[];

  beforeEach(async () => {
    failures = await restrictedSyntaxMessagesIn({
      file,
      code: 'function at({ x, y }: { x: number; y: number }) {}\n',
      ruleNames: ['no-fields-in-signature/no-restricted-syntax'],
    });
  });

  it('are left to review', () => {
    expect(failures).toEqual([]);
  });
});

const unicornRules = [
  'unicorn/filename-case',
  'unicorn/no-barrel-files',
  'unicorn/prefer-type-error',
  'unicorn/try-complexity',
];

describe('the unicorn rules rotaReady turns on', () => {
  describe.each([
    { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts', expected: unicornRules },
    { kind: 'a web component', file: noteDialog, expected: unicornRules },
    {
      kind: 'the shared package entry, the one barrel file',
      file: 'packages/shared/src/index.ts',
      expected: ['unicorn/filename-case', 'unicorn/prefer-type-error', 'unicorn/try-complexity'],
    },
  ])('when it lints $kind', ({ file, expected }) => {
    let rulesOn: string[];

    beforeEach(async () => {
      const rules = await rulesFor(file);
      rulesOn = unicornRules.filter((rule) => rules[rule]?.[0] === 2);
    });

    it('turns on as errors exactly the rules for that kind of file', () => {
      expect(rulesOn).toEqual(expected);
    });
  });

  describe.each([
    {
      problem: 'a file not named in kebab-case',
      file: 'ciReport.mjs',
      code: 'run();\n',
      rule: 'unicorn/filename-case',
    },
    {
      problem: 'a barrel file',
      file: 'ci-scripts.mjs',
      code: "export { run } from './run.mjs';\n",
      rule: 'unicorn/no-barrel-files',
    },
  ])('when it lints $problem', ({ file, code, rule }) => {
    let failedRules: (string | null)[];

    beforeEach(async () => {
      const eslint = new ESLint({
        cwd: repositoryRoot,
        overrideConfigFile: true,
        baseConfig: rotaReady({ root: repositoryRoot }),
      });
      const results = await eslint.lintText(code, { filePath: path.join(repositoryRoot, '.github/scripts', file) });
      failedRules = results.flatMap(({ messages }) => messages.map(({ ruleId }) => ruleId));
    });

    it(`fails ${rule}`, () => {
      expect(failedRules).toContain(rule);
    });
  });
});

describe('the names that may start with a verb without being a function', () => {
  describe.each([
    { kind: 'an API contract', file: 'apps/api/src/routes/roles/add-role/add-role-contract.ts' },
    { kind: 'a shared schema', file: 'packages/shared/src/venue/venue.ts' },
    { kind: 'a web component', file: noteDialog },
  ])('when it lints $kind', ({ file }) => {
    let verbPrefix: unknown[] | undefined;

    beforeEach(async () => {
      verbPrefix = (await rulesFor(file))['unicorn/no-non-function-verb-prefix'];
    });

    it('fails every such name except one ending in Contract or Schema', () => {
      expect(verbPrefix).toEqual([2, expect.objectContaining({ ignore: ['Contract$', 'Schema$'] })]);
    });
  });
});

describe('the boolean names that rotaReady checks', () => {
  describe.each([
    { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts' },
    { kind: 'a web component', file: noteDialog },
  ])('when it lints $kind', ({ file }) => {
    let booleanName: unknown[] | undefined;

    beforeEach(async () => {
      booleanName = (await rulesFor(file))['unicorn/consistent-boolean-name'];
    });

    it('checks variables and arguments but not functions that already read as questions', () => {
      expect(booleanName).toEqual([
        2,
        expect.objectContaining({ checkFunctions: 'never', checkVariables: 'always', checkArguments: 'always' }),
      ]);
    });
  });
});

describe('the braces rotaReady asks for', () => {
  describe.each([
    { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts' },
    { kind: 'a web component', file: noteDialog },
    { kind: 'a script', file: '.github/scripts/ci-report.mjs' },
  ])('when it lints $kind', ({ file }) => {
    let curly: unknown[] | undefined;

    beforeEach(async () => {
      curly = (await rulesFor(file)).curly;
    });

    it('fails every if, else and loop without braces', () => {
      expect(curly).toEqual([2, 'all']);
    });
  });
});

describe('the extra typescript-eslint rules rotaReady turns on', () => {
  const missedCase = '@typescript-eslint/switch-exhaustiveness-check';
  const unsafeAssertion = '@typescript-eslint/no-unsafe-type-assertion';
  const unsortedNumbers = '@typescript-eslint/require-array-sort-compare';

  describe.each([
    {
      kind: 'an API service',
      file: 'apps/api/src/routes/roles/add-role/add-role-service.ts',
      rules: [missedCase, unsafeAssertion, unsortedNumbers],
    },
    { kind: 'a web component', file: noteDialog, rules: [missedCase, unsafeAssertion, unsortedNumbers] },
    {
      kind: 'a shared package file',
      file: 'packages/shared/src/index.ts',
      rules: [missedCase, unsafeAssertion, unsortedNumbers],
    },
    {
      kind: 'an API test',
      file: 'apps/api/src/routes/roles/add-role/add-role.test.ts',
      rules: [missedCase, unsortedNumbers],
    },
    {
      kind: 'a web end-to-end test',
      file: 'apps/web/e2e/seed.ts',
      rules: [missedCase, unsortedNumbers],
    },
  ])('when it lints $kind', ({ file, rules }) => {
    let rulesOn: string[];

    beforeEach(async () => {
      const configured = await rulesFor(file);
      rulesOn = [missedCase, unsafeAssertion, unsortedNumbers].filter((rule) => configured[rule]?.[0] === 2);
    });

    it('turns on as errors exactly the rules that apply to that kind of file', () => {
      expect(rulesOn).toEqual(rules);
    });
  });
});

describe('the files rotaReady skips', () => {
  describe.each([
    { kind: 'a shadcn component', file: 'apps/web/src/shadcn/components/ui/dialog.tsx', isSkipped: true },
    { kind: 'a web component', file: noteDialog, isSkipped: false },
  ])('when ESLint reaches $kind', ({ file, isSkipped }) => {
    let wasSkipped: boolean;

    beforeEach(async () => {
      const eslint = new ESLint({
        cwd: repositoryRoot,
        overrideConfigFile: true,
        baseConfig: rotaReady({ root: repositoryRoot }),
      });
      wasSkipped = await eslint.isPathIgnored(path.join(repositoryRoot, file));
    });

    it(isSkipped ? 'skips it' : 'lints it', () => {
      expect(wasSkipped).toBe(isSkipped);
    });
  });
});

describe('the console rule rotaReady sets', () => {
  describe.each([
    { kind: 'an API script', file: 'apps/api/scripts/claude-log.ts' },
    { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts' },
    { kind: 'a web component', file: noteDialog },
    { kind: 'a CI script', file: '.github/scripts/ci-report.mjs' },
  ])('when it lints $kind', ({ file }) => {
    let noConsole: unknown[] | undefined;

    beforeEach(async () => {
      noConsole = (await rulesFor(file))['no-console'];
    });

    it('fails every console method', () => {
      expect(noConsole).toEqual([2, {}]);
    });
  });
});

describe('the TanStack Query rules rotaReady turns on', () => {
  const queryConfigs = query.configs['flat/recommended-strict'];
  const queryRules = [
    '@tanstack/query/exhaustive-deps',
    '@tanstack/query/infinite-query-property-order',
    '@tanstack/query/mutation-property-order',
    '@tanstack/query/no-rest-destructuring',
    '@tanstack/query/no-unstable-deps',
    '@tanstack/query/no-void-query-fn',
    '@tanstack/query/prefer-query-options',
    '@tanstack/query/stable-query-client',
  ];

  describe.each([
    { kind: 'a web component', file: noteDialog, severities: queryRules.map(() => 2) },
    { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts', severities: [] },
    { kind: 'a shared package file', file: 'packages/shared/src/index.ts', severities: [] },
  ])('when it lints $kind', ({ file, severities }) => {
    let configured: number[];

    beforeEach(async () => {
      const rules = await rulesFor(file);
      configured = Object.entries(rules)
        .filter(([rule]) => queryRules.includes(rule))
        .map(([, [severity]]) => Number(severity));
    });

    it('sets exactly the rules that apply to that kind of file, all as errors', () => {
      expect(configured).toEqual(severities);
    });
  });

  describe('when a query function uses a value missing from its key', () => {
    let messages: string[];

    beforeEach(async () => {
      const eslint = new ESLint({
        cwd: repositoryRoot,
        overrideConfigFile: true,
        overrideConfig: [
          ...queryConfigs,
          {
            files: ['**/*.ts'],
            rules: { '@tanstack/query/exhaustive-deps': 'error' },
          },
        ],
      });
      const results = await eslint.lintText(
        "import { queryOptions } from '@tanstack/react-query';\nexport function venueQuery(venueId) {\n  return queryOptions({ queryKey: ['venues'], queryFn: () => apiGet(venueId) });\n}",
        { filePath: path.join(repositoryRoot, 'packages/eslint-config/src/snippet.ts') },
      );
      messages = results.flatMap((result) => result.messages.map(({ message }) => message));
    });

    it('reports the missing value', () => {
      expect(messages).toEqual(['The following dependencies are missing in your queryKey: venueId']);
    });
  });
});

describe('the import rules rotaReady gives each API layer', () => {
  const restrictedImports = '@typescript-eslint/no-restricted-imports';
  const endpoint = 'apps/api/src/routes/roles/add-role';
  let forbidden: string[];

  describe.each([
    ['a controller', `${endpoint}/add-role-controller.ts`, ['-data']],
    ['its controller-utils', `${endpoint}/controller-utils/add-role-response.ts`, ['-data']],
    ['a service', `${endpoint}/add-role-service.ts`, ['-controller', '-router']],
    ['its service-utils', `${endpoint}/service-utils/add-role-limit.ts`, ['-controller', '-router']],
    ['a data file', `${endpoint}/add-role-data.ts`, ['-service', '-controller', '-router']],
    ['its data-utils', `${endpoint}/data-utils/add-role-query.ts`, ['-service', '-controller', '-router']],
  ])('when it lints %s', (_kind, file, expectedLayers) => {
    beforeEach(async () => {
      const [, options] = (await rulesFor(file))[restrictedImports] ?? [];
      const patterns = (options as { patterns?: { regex?: string }[] }).patterns ?? [];
      forbidden = patterns.flatMap(({ regex }) => (regex?.startsWith('-') ? [regex] : []));
    });

    it('forbids importing exactly the layers above it', () => {
      expect(forbidden.map((regex) => regex.replace(String.raw`(\.js)?$`, ''))).toEqual(expectedLayers);
    });
  });
});

describe('the shadcn dialog parts rotaReady forbids importing', () => {
  const shadcnDialog = '@/shadcn/components/ui/dialog';
  const brickNames = ['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'];
  let forbiddenNames: string[];

  describe.each([
    {
      kind: 'a new feature file',
      file: 'apps/web/src/features/special-days/components/new-dialog/new-dialog.tsx',
      names: brickNames,
    },
    { kind: 'a new route file', file: 'apps/web/src/routes/new-route.tsx', names: brickNames },
    {
      kind: 'a new app-wide component',
      file: 'apps/web/src/components/new-box/new-box.tsx',
      names: brickNames,
    },
    { kind: 'the Dialog brick', file: 'apps/web/src/components/dialog/dialog.tsx', names: [] },
    { kind: 'the DialogContent brick', file: 'apps/web/src/components/dialog-content/dialog-content.tsx', names: [] },
  ])('when it lints $kind', ({ file, names }) => {
    beforeEach(async () => {
      const [, options] = (await rulesFor(file))['no-restricted-imports'] ?? [];
      const paths = (options as { paths?: { name: string; importNames?: string[] }[] }).paths ?? [];
      forbiddenNames = paths.filter(({ name }) => name === shadcnDialog).flatMap(({ importNames = [] }) => importNames);
    });

    it('forbids exactly the names a brick replaces', () => {
      expect(forbiddenNames).toEqual(names);
    });
  });
});

describe('the shadcn item parts rotaReady forbids importing', () => {
  const brickNames = [
    'Item',
    'ItemActions',
    'ItemContent',
    'ItemDescription',
    'ItemFooter',
    'ItemGroup',
    'ItemHeader',
    'ItemTitle',
  ];
  let forbiddenNames: string[];

  describe.each([
    {
      kind: 'a new feature file',
      file: 'apps/web/src/features/rota/components/new-row/new-row.tsx',
      names: brickNames,
    },
    { kind: 'the Item brick', file: 'apps/web/src/components/item/item.tsx', names: [] },
    { kind: 'the ItemTitle brick', file: 'apps/web/src/components/item-title/item-title.tsx', names: [] },
  ])('when it lints $kind', ({ file, names }) => {
    beforeEach(async () => {
      const [, options] = (await rulesFor(file))['no-restricted-imports'] ?? [];
      const paths = (options as { paths?: { name: string; importNames?: string[] }[] }).paths ?? [];
      forbiddenNames = paths
        .filter(({ name }) => name === '@/shadcn/components/ui/item')
        .flatMap(({ importNames = [] }) => importNames);
    });

    it('forbids exactly the names a brick replaces', () => {
      expect(forbiddenNames).toEqual(names);
    });
  });
});

describe('the shadcn accordion parts rotaReady forbids importing', () => {
  const brickNames = ['Accordion', 'AccordionContent', 'AccordionItem', 'AccordionTrigger'];
  let forbiddenNames: string[];

  describe.each([
    {
      kind: 'a new feature file',
      file: 'apps/web/src/features/rota/components/new-row/new-row.tsx',
      names: brickNames,
    },
    {
      kind: 'the AccordionContent brick',
      file: 'apps/web/src/components/accordion-content/accordion-content.tsx',
      names: [],
    },
  ])('when it lints $kind', ({ file, names }) => {
    beforeEach(async () => {
      const [, options] = (await rulesFor(file))['no-restricted-imports'] ?? [];
      const paths = (options as { paths?: { name: string; importNames?: string[] }[] }).paths ?? [];
      forbiddenNames = paths
        .filter(({ name }) => name === '@/shadcn/components/ui/accordion')
        .flatMap(({ importNames = [] }) => importNames);
    });

    it('forbids exactly the names a brick replaces', () => {
      expect(forbiddenNames).toEqual(names);
    });
  });
});

describe('the shadcn card parts rotaReady forbids importing', () => {
  const brickNames = ['Card', 'CardAction', 'CardContent', 'CardDescription', 'CardFooter', 'CardHeader', 'CardTitle'];
  let forbiddenNames: string[];

  describe.each([
    {
      kind: 'a new feature file',
      file: 'apps/web/src/features/rota/components/new-panel/new-panel.tsx',
      names: brickNames,
    },
    { kind: 'the Card brick', file: 'apps/web/src/components/card/card.tsx', names: [] },
    { kind: 'the CardTitle brick', file: 'apps/web/src/components/card-title/card-title.tsx', names: [] },
  ])('when it lints $kind', ({ file, names }) => {
    beforeEach(async () => {
      const [, options] = (await rulesFor(file))['no-restricted-imports'] ?? [];
      const paths = (options as { paths?: { name: string; importNames?: string[] }[] }).paths ?? [];
      forbiddenNames = paths
        .filter(({ name }) => name === '@/shadcn/components/ui/card')
        .flatMap(({ importNames = [] }) => importNames);
    });

    it('forbids exactly the names a brick replaces', () => {
      expect(forbiddenNames).toEqual(names);
    });
  });
});

describe('the shadcn native field parts rotaReady forbids importing', () => {
  let forbiddenNames: string[];

  describe.each([
    { module: 'input', brick: 'Input' },
    { module: 'textarea', brick: 'Textarea' },
    { module: 'native-select', brick: 'NativeSelect' },
  ])('when it lints a new feature file importing from $module', ({ module, brick }) => {
    beforeEach(async () => {
      const file = 'apps/web/src/features/rota/components/new-row/new-row.tsx';
      const [, options] = (await rulesFor(file))['no-restricted-imports'] ?? [];
      const paths = (options as { paths?: { name: string; importNames?: string[] }[] }).paths ?? [];
      forbiddenNames = paths
        .filter(({ name }) => name === `@/shadcn/components/ui/${module}`)
        .flatMap(({ importNames = [] }) => importNames);
    });

    it('forbids exactly the name the brick replaces', () => {
      expect(forbiddenNames).toEqual([brick]);
    });
  });
});

const emailPage = 'apps/web/src/features/users/components/confirm-email-page/confirm-email-page.tsx';
const nestedIf =
  'export function pick(a: boolean) {\n  if (a) {\n    if (a) {\n      return 1;\n    }\n  }\n  return 2;\n}\n';
const fourDeep =
  'export function a() {\n  return () => {\n    return () => {\n      return () => {\n        return 1;\n      };\n    };\n  };\n}\n';
const threeDeepWithFlatIfs =
  'export function a(b: boolean) {\n  return () => {\n    return () => {\n      if (b) {\n        return 1;\n      }\n      if (b) {\n        return 2;\n      }\n      return [3].map((n) => n);\n    };\n  };\n}\n';

const appFiles = [
  { kind: 'an API service', file: 'apps/api/src/routes/roles/add-role/add-role-service.ts' },
  { kind: 'a web component', file: emailPage },
  { kind: 'the FieldError component', file: 'apps/web/src/components/field-error/field-error.tsx' },
  { kind: 'a shared package file', file: 'packages/shared/src/index.ts' },
  { kind: 'an ESLint rule', file: 'packages/eslint-config/src/rules/no-direct-route.ts' },
  { kind: 'an API script', file: 'apps/api/scripts/claude-log.ts' },
];

describe('the nesting rotaReady refuses in app code', () => {
  let failures: string[];

  describe.each(appFiles)('when it lints an if inside an if in $kind', ({ file }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code: nestedIf });
    });

    it('says to return early or name the inner part', () => {
      expect(failures).toEqual([expect.stringMatching(/return early.*named function/)]);
    });
  });

  describe.each(appFiles)('when it lints a function inside three others in $kind', ({ file }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code: fourDeep });
    });

    it('says to name the inner part or return early', () => {
      expect(failures).toEqual([expect.stringMatching(/named function.*return early/)]);
    });
  });

  describe.each(appFiles)('when it lints flat code in $kind', ({ file }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code: threeDeepWithFlatIfs });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });

  describe('when it lints nesting in a test', () => {
    beforeEach(async () => {
      const file = 'apps/api/src/routes/roles/add-role/__test__/add-role.test.ts';
      failures = await restrictedSyntaxMessagesIn({ file, code: `${nestedIf}${fourDeep}` });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });
});

const service = 'apps/api/src/routes/roles/add-role/add-role-service.ts';
const literalStatus = "export const isDraft = (rota: { status: string }) => rota.status === 'draft';\n";

describe('the syntax rotaReady still refuses beside the nesting', () => {
  let failures: string[];

  describe.each([
    { problem: 'a literal error code', file: service, code: "sendError('nope');\n", says: /apiErrorCode/ },
    { problem: 'a literal status in a web file', file: emailPage, code: literalStatus, says: /by its set/ },
    {
      problem: 'an API error toast by hand',
      file: emailPage,
      code: 'toast.error(apiErrorMessage(error));\n',
      says: /toastApiError/,
    },
    {
      problem: "shadcn's FieldError",
      file: emailPage,
      code: "import { FieldError } from '@/shadcn/components/ui/field';\n",
      says: /translates each message/,
    },
    {
      problem: 'a literal status in the FieldError component',
      file: 'apps/web/src/components/field-error/field-error.tsx',
      code: literalStatus,
      says: /by its set/,
    },
    {
      problem: 'a read of the real clock in a test',
      file: 'apps/api/src/routes/roles/add-role/__test__/add-role.test.ts',
      code: 'export const now = new Date();\n',
      says: /real clock/,
    },
  ])('when it lints $problem', ({ file, code, says }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code });
    });

    it('still fails it', () => {
      expect(failures).toEqual([expect.stringMatching(says)]);
    });
  });
});

type BlockArguments = { call?: string; title?: string; body?: string };
const block = ({ call = 'describe', title = "'when it saves'", body = '' }: BlockArguments = {}) =>
  `${call}(${title}, () => {\n${body}});\n`;
const around = (body: string) => block({ body: block({ body }) });

const vitestFiles = [
  { kind: 'an API test', file: 'apps/api/src/routes/roles/add-role/__test__/add-role.test.ts' },
  { kind: 'a web component test', file: 'apps/web/src/components/date-picker/date-picker.test.tsx' },
  { kind: 'a shared package test', file: 'packages/shared/src/venue/__test__/venue.test.ts' },
  { kind: 'an end-to-end Vitest file', file: 'apps/web/e2e/journey-coverage.test.ts' },
  { kind: 'a CI script test', file: '.github/scripts/board.test.mjs' },
];

describe('the whens rotaReady refuses in a Vitest file', () => {
  let failures: string[];

  describe.each(vitestFiles)('when it lints a third when in $kind', ({ file }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code: around(block()) });
    });

    it('says to make it a sibling', () => {
      expect(failures).toEqual([expect.stringMatching(/sibling and repeat the setup/)]);
    });
  });

  describe.each([
    { kind: 'a describe.each', third: block({ call: 'describe.each(cases)', title: "'when %s'" }) },
    { kind: 'a describe.each table', third: block({ call: 'describe.each`a`', title: "'when $a'" }) },
    { kind: 'a describe.skip', third: block({ call: 'describe.skip' }) },
    { kind: 'a describe.concurrent.each', third: block({ call: 'describe.concurrent.each(cases)' }) },
    { kind: 'a describe.skipIf', third: block({ call: 'describe.skipIf(isSlow)' }) },
    { kind: 'a template title', third: block({ title: '`When ${device} is turned`' }) },
    { kind: 'a describe in between', third: block({ title: "'on a phone'", body: block() }) },
  ])('when the third when is $kind', ({ third }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file: 'packages/shared/src/snippet.test.ts', code: around(third) });
    });

    it('fails it', () => {
      expect(failures).toEqual([expect.stringMatching(/sibling and repeat the setup/)]);
    });
  });

  const oneInside = block({ body: block() });
  const whenever = block({ title: "'whenever'" });
  const namedTest = block({ call: 'it' });

  describe.each([
    { kind: 'a when inside one other', code: oneInside },
    { kind: 'two whens inside a route name', code: block({ title: "'POST /roles'", body: oneInside }) },
    { kind: 'a third that only starts like when', code: around(whenever) },
    { kind: 'a test named when inside two whens', code: around(namedTest) },
  ])('when it lints $kind', ({ code }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file: 'packages/shared/src/snippet.test.ts', code });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });
});

type PlaywrightWhenArguments = { body?: string; call?: string };
const playwrightWhen = ({ body = '', call = 'test.describe' }: PlaywrightWhenArguments = {}) => block({ call, body });
const pageWhen = playwrightWhen();
const serialOnly = playwrightWhen({ call: 'test.describe.serial.only' });

describe('the whens rotaReady refuses in a Playwright file', () => {
  const file = 'apps/web/e2e/seed.ts';
  let failures: string[];

  describe.each([
    { kind: 'a when in a when', code: playwrightWhen({ body: pageWhen }) },
    {
      kind: 'serial blocks',
      code: playwrightWhen({ body: serialOnly, call: 'test.describe.serial' }),
    },
    {
      kind: 'a describe in between',
      code: playwrightWhen({ body: block({ call: 'test.describe', title: "'on a phone'", body: pageWhen }) }),
    },
  ])('when it lints $kind', ({ code }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code });
    });

    it('says to move it out', () => {
      expect(failures).toEqual([expect.stringMatching(/Move this `when` out/)]);
    });
  });

  describe.each([
    { kind: 'two side by side', code: pageWhen + pageWhen },
    {
      kind: 'a when inside a screen name',
      code: block({ call: 'test.describe', title: "'Rota'", body: pageWhen }),
    },
    { kind: 'settings for a when', code: playwrightWhen({ body: "test.describe.configure({ mode: 'serial' });\n" }) },
  ])('when it lints $kind', ({ code }) => {
    beforeEach(async () => {
      failures = await restrictedSyntaxMessagesIn({ file, code });
    });

    it('passes it', () => {
      expect(failures).toEqual([]);
    });
  });
});

const listedFile = 'apps/api/src/routes/roles/add-role/__test__/add-role.test.ts';
const beforeTheSwap = around(block());
const afterTheSwap = `${block({ body: block() })}export const now = new Date();\n`;

type SuppressionsOfArguments = { file: string; code: string };

async function suppressionsOf({ file, code }: SuppressionsOfArguments) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
    overrideConfig: [tseslint.configs.disableTypeChecked, { rules: { 'code-style/no-swappable-parameters': 'off' } }],
  });
  const results = await eslint.lintText(code, { filePath: path.join(repositoryRoot, file) });
  const rules = results.flatMap(({ messages }) => messages.map(({ ruleId }) => String(ruleId)));
  const counts = [...new Set(rules)].map((rule) => [rule, { count: rules.filter((each) => each === rule).length }]);
  return JSON.stringify({ [file]: Object.fromEntries(counts) });
}

describe('a listed file that swaps a nested when for a read of the real clock', () => {
  let folder: string;
  let failures: string[];

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'suppressions-'));
    const suppressionsLocation = path.join(folder, 'eslint-suppressions.json');
    await writeFile(suppressionsLocation, await suppressionsOf({ file: listedFile, code: beforeTheSwap }));
    failures = await restrictedSyntaxMessagesIn({ file: listedFile, code: afterTheSwap, suppressionsLocation });
  });

  afterEach(async () => {
    await rm(folder, { recursive: true });
  });

  it('fails the read of the real clock', () => {
    expect(failures).toEqual([expect.stringMatching(/real clock/)]);
  });
});
