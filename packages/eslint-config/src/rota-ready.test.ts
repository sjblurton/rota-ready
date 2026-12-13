import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from './rota-ready.ts';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const noteDialog = 'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx';
const letOffBothRules = 'apps/web/src/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields.tsx';

async function rulesFor(file: string) {
  const eslint = new ESLint({ cwd: repoRoot, overrideConfigFile: true, baseConfig: rotaReady({ root: repoRoot }) });
  const config: { rules: Record<string, unknown[]> } = await eslint.calculateConfigForFile(path.join(repoRoot, file));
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
    ['an API service', 'apps/api/src/features/roles/add-role/add-role-service.ts', typeCheckedRules],
    ['a web component', noteDialog, typeCheckedRules],
    ['a shadcn component', 'apps/web/src/shadcn/components/ui/dialog.tsx', typeCheckedRules],
    ['a shared package file', 'packages/shared/src/index.ts', typeCheckedRules],
    ['an ESLint rule', 'packages/eslint-config/src/rules/no-comments.ts', typeCheckedRules],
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
        'code-style/item-folders',
        'code-style/no-comments',
        'code-style/no-hooks-in-tsx',
        'code-style/no-native-date-input',
        'code-style/one-component-per-file',
        'code-style/private-children',
      ],
    ],
    [
      'an app-wide component',
      'apps/web/src/components/date-picker/date-picker.tsx',
      [
        'code-style/item-folders',
        'code-style/no-comments',
        'code-style/no-hooks-in-tsx',
        'code-style/no-native-date-input',
        'code-style/one-component-per-file',
        'code-style/private-children',
      ],
    ],
    [
      'a feature component on both let-off lists',
      letOffBothRules,
      [
        'code-style/item-folders',
        'code-style/no-comments',
        'code-style/no-native-date-input',
        'code-style/private-children',
      ],
    ],
    [
      'a feature component test',
      'apps/web/src/features/special-days/components/note-dialog/note-dialog.test.tsx',
      [
        'code-style/item-folders',
        'code-style/no-comments',
        'code-style/no-native-date-input',
        'code-style/private-children',
      ],
    ],
    [
      'a feature .ts file',
      'apps/web/src/features/special-days/components/note-dialog/use-open.ts',
      ['code-style/item-folders', 'code-style/no-comments', 'code-style/private-children'],
    ],
    [
      'a route',
      'apps/web/src/routes/special-days.tsx',
      ['code-style/no-comments', 'code-style/no-native-date-input', 'code-style/private-children'],
    ],
    ['a shadcn component', 'apps/web/src/shadcn/components/ui/dialog.tsx', ['code-style/private-children']],
    ['a journey file', 'apps/web/e2e/journey-page.ts', ['code-style/no-comments', 'code-style/private-children']],
    [
      'an API service',
      'apps/api/src/features/roles/add-role/add-role-service.ts',
      [
        'code-style/no-comments',
        'code-style/no-direct-route',
        'code-style/no-try-in-services',
        'code-style/private-children',
      ],
    ],
    [
      'an API controller',
      'apps/api/src/features/rota/ask/ask-controller.ts',
      [
        'code-style/controller-in-endpoint-folder',
        'code-style/no-comments',
        'code-style/no-direct-route',
        'code-style/private-children',
      ],
    ],
    [
      'an API lib file',
      'apps/api/src/lib/auth.ts',
      ['code-style/no-comments', 'code-style/no-direct-route', 'code-style/private-children'],
    ],
    ['an API test helper', 'apps/api/__test__/seed.ts', ['code-style/no-comments', 'code-style/private-children']],
    ['a shared package file', 'packages/shared/src/index.ts', ['code-style/no-comments']],
  ])('when it lints %s', (_file, file, expectedRules) => {
    beforeEach(async () => {
      rulesOn = await rulesOnFor(file);
    });

    it('turns on exactly the rules for that kind of file', () => {
      expect(rulesOn).toEqual(expectedRules);
    });
  });
});
