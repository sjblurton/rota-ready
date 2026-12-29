import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'screens-summary.mjs');

describe('screens-summary', () => {
  let repository;

  function git(...gitArguments) {
    return spawnSync('git', ['-c', 'user.name=Someone', '-c', 'user.email=someone@example.com', ...gitArguments], {
      cwd: repository,
      encoding: 'utf8',
    });
  }

  beforeEach(() => {
    repository = mkdtempSync(path.join(tmpdir(), 'screens-summary-'));
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'first');
  });

  afterEach(() => {
    rmSync(repository, { recursive: true, force: true });
  });

  describe('when a changed picture is in a folder', () => {
    it('keeps the folder in the download, so it can be unzipped over the committed pictures', () => {
      mkdirSync(path.join(repository, 'screens', 'help', 'add-staff'), { recursive: true });
      writeFileSync(path.join(repository, 'screens', 'help', 'add-staff', 'step-1.png'), 'new');

      spawnSync(process.execPath, [script, 'screens', 'HEAD', 'HEAD', 'summary.json', 'changed'], { cwd: repository });

      expect(existsSync(path.join(repository, 'changed', 'help', 'add-staff', 'step-1.png'))).toBe(true);
    });
  });
});
