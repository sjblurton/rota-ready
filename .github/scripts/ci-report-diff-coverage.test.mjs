import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseChangedLines, isMeasuredFile, isCiScript } from './ci-report-changed-lines.mjs';
import { diffCoverage, lineLink, untestedLineCells } from './ci-report-diff-coverage.mjs';

describe('parseChangedLines', () => {
  const diff = [
    'diff --git a/apps/api/src/a.ts b/apps/api/src/a.ts',
    '--- a/apps/api/src/a.ts',
    '+++ b/apps/api/src/a.ts',
    '@@ -3,2 +3,3 @@ function x',
    '@@ -10 +11 @@',
    '@@ -20,2 +22,0 @@',
    'diff --git a/gone.ts b/gone.ts',
    '--- a/gone.ts',
    '+++ /dev/null',
    '@@ -1,4 +0,0 @@',
  ].join('\n');

  it('lists the added or changed lines of each file', () => {
    expect(parseChangedLines(diff)).toEqual(new Map([['apps/api/src/a.ts', [3, 4, 5, 11]]]));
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
    ['docs/testing-and-ci.md', false],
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
