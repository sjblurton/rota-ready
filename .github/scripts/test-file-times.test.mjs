import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { slowestApiTestLines } from './ci-report-slowest.mjs';
import { changedFilesOrNone, changedFilesSince, judgeTestFileTimes, verdict } from './test-file-times.mjs';

const times = [
  ...['a', 'b', 'c', 'd', 'e'].map((name) => ({ file: `${name}.test.ts`, seconds: 1 })),
  { file: 'slow.test.ts', seconds: 9 },
];

function slowVerdict(changedFiles) {
  return judgeTestFileTimes(times, changedFiles).files.find(({ file }) => file === 'slow.test.ts');
}

describe('judgeTestFileTimes', () => {
  describe('when a pull request changes a file over the limit', () => {
    it('fails it', () => {
      expect(slowVerdict(new Set(['slow.test.ts'])).verdict).toBe(verdict.fail);
    });
  });

  describe('when a pull request leaves a file over the limit alone', () => {
    it('only warns, and still says it is over the limit', () => {
      const slow = slowVerdict(new Set(['other.ts']));
      expect(slow).toMatchObject({ verdict: verdict.warn, isOverLimit: true });
    });
  });

  describe('when there is no pull request, as on main', () => {
    it('only warns', () => {
      expect(slowVerdict().verdict).toBe(verdict.warn);
    });
  });
});

describe('changedFilesOrNone', () => {
  const repositoryRoot = mkdtempSync(path.join(tmpdir(), 'changed-files-'));
  const git = (...arguments_) =>
    execFileSync('git', ['-c', 'user.email=a@b.c', '-c', 'user.name=a', '-C', repositoryRoot, ...arguments_], {
      encoding: 'utf8',
    });

  describe('when git cannot diff against the base', () => {
    it('names no changed files instead of throwing', () => {
      expect(changedFilesOrNone({ repositoryRoot, base: 'HEAD^1' })).toEqual(new Set());
    });

    it('throws for the check, which must not pass silently', () => {
      expect(() => changedFilesSince({ repositoryRoot, base: 'HEAD^1' })).toThrow();
    });
  });

  describe('when main moved on after the pull request branched', () => {
    beforeAll(() => {
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '-m', 'start');
      git('checkout', '-q', '-b', 'pr');
      mkdirSync(path.join(repositoryRoot, 'apps/api'), { recursive: true });
      writeFileSync(path.join(repositoryRoot, 'apps/api/mine.test.ts'), 'a');
      git('add', '.');
      git('commit', '-q', '-m', 'pr');
      git('checkout', '-q', 'main');
      mkdirSync(path.join(repositoryRoot, 'apps/api'), { recursive: true });
      writeFileSync(path.join(repositoryRoot, 'apps/api/theirs.test.ts'), 'b');
      git('add', '.');
      git('commit', '-q', '-m', 'main');
      git('merge', '-q', '--no-ff', '-m', 'merge ref', 'pr');
    });

    it('marks as failing only the slow files the pull request changed in the report', () => {
      const entry = (file, seconds) => ({
        name: path.join(repositoryRoot, file),
        startTime: 0,
        endTime: seconds * 1000,
      });
      const fast = ['a', 'b', 'c', 'd', 'e'].map((name) => entry(`apps/api/${name}.test.ts`, 1));
      mkdirSync(path.join(repositoryRoot, 'apps/api'), { recursive: true });
      writeFileSync(
        path.join(repositoryRoot, 'apps/api/test-report.json'),
        JSON.stringify({
          testResults: [...fast, entry('apps/api/mine.test.ts', 20), entry('apps/api/theirs.test.ts', 20)],
        }),
      );
      const lines = slowestApiTestLines(repositoryRoot).join('\n');
      expect(lines).toContain('mine.test.ts` | 20.0 s (fails CI)');
      expect(lines).toContain('theirs.test.ts` | 20.0 s |');
    });

    it("lists only the pull request's files, as the check does", () => {
      expect(changedFilesOrNone({ repositoryRoot, base: 'HEAD^1' })).toEqual(new Set(['apps/api/mine.test.ts']));
    });
  });
});
