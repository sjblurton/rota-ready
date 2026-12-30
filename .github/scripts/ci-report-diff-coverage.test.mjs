import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseChangedLines, parseHunks, headlineOf, isMeasuredFile, isCiScript } from './ci-report-changed-lines.mjs';
import { diffCoverage, lineLink, untestedLineCells } from './ci-report-diff-coverage.mjs';

describe('parseChangedLines', () => {
  const diff = [
    'diff --git a/apps/api/src/a.ts b/apps/api/src/a.ts',
    '--- a/apps/api/src/a.ts',
    '+++ b/apps/api/src/a.ts',
    '@@ -3,2 +3,3 @@ function x',
    '-a',
    '-b',
    '+c',
    '+d',
    '+e',
    '@@ -10 +11 @@',
    '-f',
    '+g',
    '@@ -20,2 +22,0 @@',
    '-h',
    '-i',
    'diff --git a/gone.ts b/gone.ts',
    '--- a/gone.ts',
    '+++ /dev/null',
    '@@ -1,4 +0,0 @@',
    '-a',
    '-b',
    '-c',
    '-d',
  ].join('\n');

  it('lists the added or changed lines of each file', () => {
    expect(parseChangedLines(diff)).toEqual(new Map([['apps/api/src/a.ts', [3, 4, 5, 11]]]));
  });
});

const header = (file) => [`diff --git a/${file} b/${file}`, `--- a/${file}`, `+++ b/${file}`];

describe('parseChangedLines headers', () => {
  describe('when an added line starts with "++ "', () => {
    const diff = [...header('apps/api/src/a.ts'), '@@ -1 +1,2 @@', '+x', '+++ step'].join('\n');

    it('keeps it as a line of the file, not a new file', () => {
      expect(parseChangedLines(diff)).toEqual(new Map([['apps/api/src/a.ts', [1, 2]]]));
    });
  });

  describe('when a path has a space', () => {
    const diff = [
      ...header('apps/api/src/a b.ts').slice(0, 2),
      '+++ b/apps/api/src/a b.ts\t',
      '@@ -0,0 +1 @@',
      '+x',
    ].join('\n');

    it('reads the path without the trailing tab', () => {
      expect([...parseChangedLines(diff).keys()]).toEqual(['apps/api/src/a b.ts']);
    });
  });

  describe('when git quotes a path with a quote and a tab', () => {
    const diff = [
      String.raw`diff --git "a/x\"y\tz.ts" "b/x\"y\tz.ts"`,
      String.raw`+++ "b/x\"y\tz.ts"`,
      '@@ -0,0 +1 @@',
      '+x',
    ].join('\n');

    it('unquotes it', () => {
      expect([...parseChangedLines(diff).keys()]).toEqual(['x"y\tz.ts']);
    });
  });
});

describe('headlineOf', () => {
  const hunks = parseHunks(
    ['+++ b/f.ts', '@@ -2,0 +2,2 @@', '+m', '+m', '@@ -9,3 +11,1 @@', '-a', '-b', '-c', '+n'].join('\n'),
  ).get('f.ts');

  it.each([
    [1, 1],
    [2, undefined],
    [3, undefined],
    [4, 2],
    [10, 8],
    [11, undefined],
    [12, 12],
  ])('merge line %i is head line %s', (line, expected) => {
    expect(headlineOf({ hunks, line })).toBe(expected);
  });
});

describe('isMeasuredFile', () => {
  it.each([
    ['apps/api/src/a/b.ts', true],
    ['packages/shared/src/c.ts', true],
    ['apps/web/src/routes/login.tsx', true],
    ['apps/web/src/routes/login.test.tsx', false],
    ['apps/api/src/a/__test__/b.ts', false],
    ['apps/web/src/shadcn/button.tsx', false],
    ['apps/web/e2e/journey.ts', false],
    ['apps/api/prisma/migrations/1/migration.sql', false],
    ['apps/web/src/i18n/en.json', false],
    ['docs/developing/ci-report.md', false],
    ['eslint.config.js', false],
  ])('%s is measured: %s', (file, isMeasured) => {
    expect(isMeasuredFile(file)).toBe(isMeasured);
  });
});

describe('isCiScript', () => {
  it('counts a script in .github/scripts but not its test', () => {
    expect([isCiScript('.github/scripts/a.mjs'), isCiScript('.github/scripts/a.test.mjs')]).toEqual([true, false]);
  });
});

describe('lineLink', () => {
  it('links the line in the PR files tab by the SHA-256 of the path', () => {
    const path = 'apps/api/src/a.ts';
    const hash = createHash('sha256').update(path).digest('hex');
    expect(lineLink({ repositoryUrl: 'https://github.com/o/r', pullNumber: '7', path, firstLine: 12 })).toBe(
      `https://github.com/o/r/pull/7/files#diff-${hash}R12`,
    );
  });
});

describe('untestedLineCells', () => {
  it('joins neighbouring lines into one range linking the first', () => {
    const cells = untestedLineCells({ lines: [3, 4, 5, 9], linkTo: (line) => `u${line}` });
    expect(cells).toBe('[3–5](u3), [9](u9)');
  });

  it('shows a range without a link when its first line has none', () => {
    expect(untestedLineCells({ lines: [3, 4], linkTo: () => {} })).toBe('3–4');
  });
});

const file = ({ ran = [], notRun = [], branches = [] }) => ({
  lines: new Map([...ran.map((line) => [line, true]), ...notRun.map((line) => [line, false])]),
  branches,
});

describe('diffCoverage', () => {
  const coverage = new Map([
    ['apps/api/src/a.ts', file({ ran: [1, 2], notRun: [3], branches: [{ line: 2, isRun: false }] })],
    ['apps/web/src/b.tsx', file({ ran: [1] })],
  ]);

  describe('when changed lines include non-code lines and files no tool measured', () => {
    const changed = new Map([
      ['apps/api/src/a.ts', [1, 2, 3, 40]],
      ['apps/web/src/b.tsx', [1]],
      ['apps/web/src/c.tsx', [1]],
    ]);
    const result = diffCoverage({ changed, coverage });

    it('counts only the lines a tool measured', () => {
      expect([result.tested, result.total]).toEqual([3, 4]);
    });

    it('lists the untested lines by file', () => {
      expect(result.untested).toEqual([{ path: 'apps/api/src/a.ts', lines: [3] }]);
    });

    it('counts a branch on a changed line that never ran', () => {
      expect(result.branchesNotRun).toBe(1);
    });
  });
});
