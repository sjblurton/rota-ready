import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  journeyFilesChangedSince,
  MANY_FILES,
  REPEATS,
  REPEATS_FOR_MANY_FILES,
  repeatsFor,
} from './repeated-journey-files.mjs';

describe('repeatsFor', () => {
  describe('when a few journey files changed', () => {
    it('repeats each the full number of times', () => {
      expect(repeatsFor(MANY_FILES - 1)).toBe(REPEATS);
    });
  });

  describe('when many journey files changed', () => {
    it('repeats each fewer times, so the job stays about as long', () => {
      expect(repeatsFor(MANY_FILES)).toBe(REPEATS_FOR_MANY_FILES);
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
