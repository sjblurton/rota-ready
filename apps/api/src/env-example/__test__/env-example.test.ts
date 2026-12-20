import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';

const repositoryRoot = fileURLToPath(new URL('../../../../..', import.meta.url));
const thisFile = fileURLToPath(import.meta.url);
const sourceExtensions = ['.ts', '.tsx', '.mts', '.mjs', '.js'];
const skippedFolders = new Set(['node_modules', 'dist', 'generated', 'coverage', 'test-results', 'playwright-report']);

const SET_BY_THE_RUNNER = [
  { reason: 'CI and Render set it', names: ['CI', 'GITHUB_SHA', 'RENDER_GIT_COMMIT'] },
  { reason: 'Node, Vite and Vitest set it', names: ['NODE_ENV', 'DEV', 'VITEST_POOL_ID'] },
  { reason: 'a terminal sets it to turn colour off', names: ['NO_COLOR'] },
  { reason: 'the Playwright config sets it for the stub servers', names: ['ANTHROPIC_STUB_PORT', 'GOV_UK_STUB_PORT'] },
];
const SET_BY_THE_E2E_HARNESS_PREFIX = 'E2E_';

const PROCESS_ENV_NAME = /process\.env\.([A-Z][A-Z0-9_]*)/g;
const PROCESS_ENV_INDEXED_NAME = /process\.env\[\s*['"]([A-Z][A-Z0-9_]*)['"]\s*\]/g;
const IMPORT_META_ENV_NAME = /import\.meta\.env\.([A-Z][A-Z0-9_]*)/g;
const NAME_PASSED_TO_HELPER = /\b(?:requiredEnv|wholeNumberAboveZero)\(\s*['"]([A-Z][A-Z0-9_]*)['"]/g;
const DESTRUCTURED_ENV_NAMES = /const\s*\{([^}]*)\}\s*=\s*(?:process|import\.meta)\.env\b/g;
const LOADED_ENV_NAME = /loadEnv\([^)]*\)\.([A-Z][A-Z0-9_]*)/g;
const LISTED_NAME = /^#?\s*([A-Z][A-Z0-9_]*)=/;

const READ_PATTERNS = [
  PROCESS_ENV_NAME,
  PROCESS_ENV_INDEXED_NAME,
  IMPORT_META_ENV_NAME,
  NAME_PASSED_TO_HELPER,
  LOADED_ENV_NAME,
];

function envNamesRead(source: string) {
  const destructured = [...source.matchAll(DESTRUCTURED_ENV_NAMES)].flatMap((match) =>
    (match[1] ?? '').split(',').map((part) => part.split(':', 1)[0]?.trim() ?? ''),
  );
  return [
    ...READ_PATTERNS.flatMap((pattern) => [...source.matchAll(pattern)].map((match) => match[1] ?? '')),
    ...destructured.filter((name) => /^[A-Z][A-Z0-9_]*$/.test(name)),
  ];
}

function envNamesListed(envExample: string) {
  return envExample
    .split('\n')
    .map((line) => LISTED_NAME.exec(line)?.[1])
    .filter((name) => name !== undefined);
}

function sourceFilesUnder(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      return skippedFolders.has(entry.name) ? [] : sourceFilesUnder(entryPath);
    }
    return entryPath !== thisFile && sourceExtensions.some((extension) => entry.name.endsWith(extension))
      ? [entryPath]
      : [];
  });
}

function isSetByTheRunner(name: string) {
  return name.startsWith(SET_BY_THE_E2E_HARNESS_PREFIX) || SET_BY_THE_RUNNER.some(({ names }) => names.includes(name));
}

describe('envNamesRead', () => {
  let names: string[];

  describe.each([
    ['process.env.SOMETHING_NEW', 'const a = process.env.SOMETHING_NEW;'],
    ['process.env with brackets', "const a = process.env['SOMETHING_NEW'];"],
    ['import.meta.env', 'const a = import.meta.env.SOMETHING_NEW;'],
    ['a name passed to wholeNumberAboveZero', "wholeNumberAboveZero('SOMETHING_NEW', 5)"],
    ['a name passed to requiredEnv', "requiredEnv('SOMETHING_NEW')"],
    ['a destructured process.env', 'const { SOMETHING_NEW } = process.env;'],
    ['a name read from loadEnv', "loadEnv(mode, envDir, '').SOMETHING_NEW"],
  ])('when the source reads a variable with %s', (_how, source) => {
    beforeEach(() => {
      names = envNamesRead(source);
    });

    it('finds the name', () => {
      expect(names).toEqual(['SOMETHING_NEW']);
    });
  });
});

describe('envNamesListed', () => {
  let names: string[];

  beforeEach(() => {
    names = envNamesListed(
      ['# A heading.', 'LISTED=1', '# COMMENTED_OUT=2', '# Not a variable: just prose.'].join('\n'),
    );
  });

  it('counts a variable that is set and one that is commented out', () => {
    expect(names).toEqual(['LISTED', 'COMMENTED_OUT']);
  });
});

describe('.env.example', () => {
  const listed = envNamesListed(readFileSync(path.join(repositoryRoot, '.env.example'), 'utf8'));
  const read = new Map<string, Set<string>>();
  for (const folder of ['apps', 'packages']) {
    const files = sourceFilesUnder(path.join(repositoryRoot, folder));
    for (const file of files) {
      const names = envNamesRead(readFileSync(file, 'utf8'));
      for (const name of names) {
        read.set(name, new Set([...(read.get(name) ?? []), path.relative(repositoryRoot, file)]));
      }
    }
  }

  it('finds the variables the source reads, so the scan is not empty', () => {
    expect([...read.keys()]).toContain('DATABASE_URL');
  });

  it('lists every variable the source reads, apart from the ones the runner sets', () => {
    const missing = [...read]
      .filter(([name]) => !isSetByTheRunner(name) && !listed.includes(name))
      .map(([name, files]) => `${name} (read in ${[...files].join(', ')})`);
    expect(missing).toEqual([]);
  });
});
