import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'fetch-main-journey-coverage.sh');

const fakeGh = `#!/usr/bin/env bash
if [ "$1" = api ]; then echo "$FOUND_RUN"; exit 0; fi
echo "$*" > "$DOWNLOAD_LOG"
`;

describe('fetch-main-journey-coverage', () => {
  let root;
  let result;

  function fetchFor(foundRun) {
    result = spawnSync(script, ['owner/repo', 'main-journey-coverage'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        FOUND_RUN: foundRun,
        DOWNLOAD_LOG: path.join(root, 'download.log'),
      },
    });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'fetch-main-coverage-'));
    writeFileSync(path.join(root, 'gh'), fakeGh, { mode: 0o755 });
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when main has saved a journey coverage artifact', () => {
    beforeEach(() => {
      fetchFor('4242');
    });

    it('succeeds', () => {
      expect(result.status).toBe(0);
    });

    it('downloads the artifact of the run that saved it', () => {
      expect(readFileSync(path.join(root, 'download.log'), 'utf8').trim()).toBe(
        'run download 4242 --repo owner/repo --name journey-coverage-main --dir main-journey-coverage',
      );
    });
  });

  describe('when main has no unexpired artifact', () => {
    beforeEach(() => {
      fetchFor('');
    });

    it('succeeds without downloading anything', () => {
      expect([result.status, existsSync(path.join(root, 'download.log'))]).toEqual([0, false]);
    });
  });
});
