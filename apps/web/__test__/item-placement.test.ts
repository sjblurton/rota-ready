import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

type ImportGraph = Record<string, string[]>;

const webSource = fileURLToPath(new URL('../src/', import.meta.url));
const importSpecifier = /(?:from|import)\s*\(?\s*'([^']+)'/g;
const entryUser = 'a route or main.tsx';
const otherScopeUser = 'another feature';

function codeFilesIn(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      return codeFilesIn(full);
    }
    return /\.tsx?$/.test(entry.name) ? [path.relative(webSource, full)] : [];
  });
}

type ImportReference = { importer: string; specifier: string };

function resolveFrom({ importer, specifier }: ImportReference) {
  if (!specifier.startsWith('@/') && !specifier.startsWith('.')) {
    return null;
  }
  const base = specifier.startsWith('@/') ? specifier.slice(2) : path.join(path.dirname(importer), specifier);
  return (
    [base, `${base}.ts`, `${base}.tsx`].find((file) =>
      fs.statSync(path.join(webSource, file), { throwIfNoEntry: false })?.isFile(),
    ) ?? null
  );
}

function importGraphOfTheWebApp(): ImportGraph {
  const files = codeFilesIn(webSource).filter((file) => !file.startsWith('shadcn/') && file !== 'routeTree.gen.ts');
  return Object.fromEntries(
    files.map((file) => {
      const source = fs.readFileSync(path.join(webSource, file), 'utf8');
      const imported = [...source.matchAll(importSpecifier)].flatMap(
        ([, specifier = '']) => resolveFrom({ importer: file, specifier }) ?? [],
      );
      return [file, imported];
    }),
  );
}

function topLevelItemOf(file: string) {
  const [top, second, third, item, ...rest] = file.split('/');
  if (top === 'features' && rest.length > 0) {
    return { scope: `features/${String(second)}`, item: [top, second, third, item].join('/') };
  }
  const isAppWide = top === 'components' || top === 'lib';
  if (isAppWide && third !== undefined) {
    return { scope: 'app', item: `${top}/${String(second)}` };
  }
  return null;
}

type TopLevelItem = NonNullable<ReturnType<typeof topLevelItemOf>>;

type UserOfArguments = { importer: string; importerItem: TopLevelItem | null; targetItem: TopLevelItem };

function userOf({ importer, importerItem, targetItem }: UserOfArguments) {
  if (importer === 'main.tsx' || importer.startsWith('routes/')) {
    return entryUser;
  }
  if (importerItem && importerItem.scope !== targetItem.scope) {
    return otherScopeUser;
  }
  return importerItem?.item;
}

function itemsInTheWrongPlace(graph: ImportGraph) {
  const users = new Map<string, Set<string>>();
  for (const [importer, imported] of Object.entries(graph)) {
    const importerItem = topLevelItemOf(importer);
    for (const target of imported) {
      const targetItem = topLevelItemOf(target);
      if (!targetItem || importerItem?.item === targetItem.item) {
        continue;
      }
      const user = userOf({ importer, importerItem, targetItem });
      if (user) {
        users.set(targetItem.item, (users.get(targetItem.item) ?? new Set()).add(user));
      }
    }
  }
  const items = new Set(Object.keys(graph).flatMap((file) => topLevelItemOf(file)?.item ?? []));
  return [...items]
    .filter((item) => {
      const itemUsers = users.get(item) ?? new Set();
      return !itemUsers.has(entryUser) && !itemUsers.has(otherScopeUser) && itemUsers.size < 2;
    })
    .toSorted();
}

const rota = 'features/rota/components';
const panel = `${rota}/draft-panel/draft-panel.tsx`;
const grid = `${rota}/rota-grid/rota-grid.tsx`;
const hook = 'features/rota/hooks/use-draft/use-draft.ts';

describe('where an item sits', () => {
  let misplaced: string[];

  describe('when the web app is checked', () => {
    beforeEach(() => {
      misplaced = itemsInTheWrongPlace(importGraphOfTheWebApp());
    });

    it('keeps every item in its kind folder used by two items, an entry or another feature', () => {
      expect(misplaced).toEqual([]);
    });
  });

  describe('when only one item in the feature uses an item in its kind folder', () => {
    beforeEach(() => {
      misplaced = itemsInTheWrongPlace({
        [panel]: [hook],
        [hook]: [],
        'routes/rota.tsx': [panel],
      });
    });

    it('reports it, to move inside that item', () => {
      expect(misplaced).toEqual(['features/rota/hooks/use-draft']);
    });
  });

  describe('when an item in its kind folder is used only by its own files', () => {
    beforeEach(() => {
      misplaced = itemsInTheWrongPlace({
        [hook]: [],
        'features/rota/hooks/use-draft/use-draft.test.ts': [hook],
        'routes/rota.tsx': [],
      });
    });

    it('reports it', () => {
      expect(misplaced).toEqual(['features/rota/hooks/use-draft']);
    });
  });

  describe('when only one app-wide item uses an app-wide item', () => {
    beforeEach(() => {
      misplaced = itemsInTheWrongPlace({
        'components/app-shell/app-shell.tsx': ['components/api-status-alert/api-status-alert.tsx'],
        'components/api-status-alert/api-status-alert.tsx': [],
        'routes/__root.tsx': ['components/app-shell/app-shell.tsx'],
      });
    });

    it('reports it', () => {
      expect(misplaced).toEqual(['components/api-status-alert']);
    });
  });

  describe.each([
    ['two items in the feature use it', { [panel]: [hook], [grid]: [hook], 'routes/rota.tsx': [panel, grid] }],
    ['a route uses it', { [hook]: [], 'routes/rota.tsx': [hook] }],
    [
      'main.tsx uses it',
      { 'components/page-loading/page-loading.tsx': [], 'main.tsx': ['components/page-loading/page-loading.tsx'] },
    ],
    [
      'another feature uses it',
      {
        [hook]: [],
        'features/staff-members/components/staff-page/staff-page.tsx': [hook],
        'routes/staff.tsx': ['features/staff-members/components/staff-page/staff-page.tsx'],
      },
    ],
    [
      'a feature uses an app-wide item',
      { 'lib/api/api.ts': [], [hook]: ['lib/api/api.ts'], 'routes/rota.tsx': [hook] },
    ],
    [
      'one item uses a private item inside it',
      { [panel]: [`${rota}/draft-panel/use-draft/use-draft.ts`], 'routes/rota.tsx': [panel] },
    ],
  ])('when %s', (_case, graph: ImportGraph) => {
    beforeEach(() => {
      misplaced = itemsInTheWrongPlace(graph);
    });

    it('reports nothing', () => {
      expect(misplaced).toEqual([]);
    });
  });
});
