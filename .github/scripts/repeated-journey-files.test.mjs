import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  FILE_RUN_BUDGET,
  FILES_RUN_ON_THEIR_OWN,
  journeyFilesChangedSince,
  MOST_REPEATS,
  planRepeats,
  repeatsFor,
} from './repeated-journey-files.mjs';

describe('repeatsFor', () => {
  describe('when a few journey files changed', () => {
    it('repeats each the most times', () => {
      expect(repeatsFor(2)).toBe(MOST_REPEATS);
    });
  });

  describe('when more files changed', () => {
    it('repeats each fewer times, so the file runs stay within the budget', () => {
      expect(repeatsFor(8) * 8).toBeLessThanOrEqual(FILE_RUN_BUDGET);
      expect(repeatsFor(8)).toBeLessThan(MOST_REPEATS);
    });
  });

  describe('when there are too many files for two repeats each', () => {
    it('repeats none', () => {
      expect(repeatsFor(FILE_RUN_BUDGET / 2 + 1)).toBe(0);
    });
  });
});

describe('planRepeats', () => {
  describe('when a file shares global state with its repeats', () => {
    it('keeps it out of the shared run', () => {
      const [alone] = FILES_RUN_ON_THEIR_OWN;
      const plan = planRepeats([alone, 'apps/web/e2e/other.e2e.ts']);
      expect(plan).toMatchObject({ files: ['e2e/other.e2e.ts'], filesOnTheirOwn: ['e2e/operator.e2e.ts'] });
    });
  });

  describe('when there are too many files', () => {
    it('plans no run and warns', () => {
      const many = Array.from({ length: FILE_RUN_BUDGET }, (_, index) => `apps/web/e2e/f${index}.e2e.ts`);
      const plan = planRepeats(many);
      expect(plan.files).toEqual([]);
      expect(plan.warning).toContain('none are repeated');
    });
  });

  describe('when no journey file changed', () => {
    it('plans nothing and says nothing', () => {
      expect(planRepeats([])).toMatchObject({ files: [], repeats: 0, warning: '' });
    });
  });
});

describe('journeyFilesChangedSince', () => {
  const repositoryRoot = mkdtempSync(path.join(tmpdir(), 'journey-files-'));
  const git = (...arguments_) =>
    execFileSync('git', ['-c', 'user.email=a@b.c', '-c', 'user.name=a', '-C', repositoryRoot, ...arguments_], {
      encoding: 'utf8',
    });
  const write = (file) => {
    mkdirSync(path.dirname(path.join(repositoryRoot, file)), { recursive: true });
    writeFileSync(path.join(repositoryRoot, file), file);
  };

  beforeAll(() => {
    git('init', '-q', '-b', 'main');
    write('apps/web/e2e/gone.e2e.ts');
    write('apps/web/e2e/kept.e2e.ts');
    git('add', '.');
    git('commit', '-q', '-m', 'start');
    git('checkout', '-q', '-b', 'pr');
    rmSync(path.join(repositoryRoot, 'apps/web/e2e/gone.e2e.ts'));
    write('apps/web/e2e/kept.txt');
    write('apps/web/e2e/phone-dialogs/new.e2e.ts');
    write('apps/web/e2e/journey-page.ts');
    write('apps/web/e2e/bad name;.e2e.ts');
    write('apps/web/e2e/key-screens.screens.ts');
    write('apps/web/src/thing.ts');
    git('add', '-A');
    git('commit', '-q', '-m', 'pr');
  });

  describe('when a pull request adds a journey file, deletes one and changes other files', () => {
    it('names only the journey files that still exist', () => {
      expect(journeyFilesChangedSince({ repositoryRoot, base: 'main' })).toEqual([
        'apps/web/e2e/phone-dialogs/new.e2e.ts',
      ]);
    });
  });

  describe('when a pull request changes no journey file', () => {
    it('names none', () => {
      expect(journeyFilesChangedSince({ repositoryRoot, base: 'pr' })).toEqual([]);
    });
  });
});
