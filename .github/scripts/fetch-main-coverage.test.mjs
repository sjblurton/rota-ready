import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'fetch-main-coverage.sh');

const fakeGh = String.raw`#!/usr/bin/env bash
if [ "$1" = api ] && [[ "$2" == *"/artifacts"* ]]; then
  [[ "$2" == *"/runs/$WITH_ARTIFACT/"* ]] && echo 1 || echo 0
  exit 0
fi
if [ "$1" = api ]; then echo "$RUNS" | tr ' ' '\n'; echo "$*" > "$LIST_LOG"; exit 0; fi
echo "$*" > "$DOWNLOAD_LOG"
`;

describe('fetch-main-coverage', () => {
  let root;
  let result;

  function fetchFor({ runs, withArtifact, workflow = 'journey-coverage.yml', artifact = 'journey-coverage-main' }) {
    result = spawnSync(script, ['owner/repo', workflow, artifact, 'main-journey-coverage'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        RUNS: runs,
        WITH_ARTIFACT: withArtifact,
        LIST_LOG: path.join(root, 'list.log'),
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
      fetchFor({ runs: '4243 4242 4241', withArtifact: '4242' });
    });

    it('succeeds', () => {
      expect(result.status).toBe(0);
    });

    it('lists only successful push runs on main of this repository', () => {
      const listing = readFileSync(path.join(root, 'list.log'), 'utf8');
      expect(listing).toContain('workflows/journey-coverage.yml/runs?event=push&branch=main&status=success');
    });

    it('downloads the artifact of the newest run that has one', () => {
      expect(readFileSync(path.join(root, 'download.log'), 'utf8').trim()).toBe(
        'run download 4242 --repo owner/repo --name journey-coverage-main --dir main-journey-coverage',
      );
    });
  });

  describe('when asked for the package coverage', () => {
    beforeEach(() => {
      fetchFor({
        runs: '4243 4242',
        withArtifact: '4243',
        workflow: 'package-coverage.yml',
        artifact: 'package-coverage-main',
      });
    });

    it('lists the runs of its own workflow', () => {
      expect(readFileSync(path.join(root, 'list.log'), 'utf8')).toContain('workflows/package-coverage.yml/runs?');
    });

    it('downloads its own artifact', () => {
      expect(readFileSync(path.join(root, 'download.log'), 'utf8').trim()).toBe(
        'run download 4243 --repo owner/repo --name package-coverage-main --dir main-journey-coverage',
      );
    });
  });

  describe('when no recent run has an unexpired artifact', () => {
    beforeEach(() => {
      fetchFor({ runs: '4243 4242', withArtifact: '' });
    });

    it('succeeds without downloading anything', () => {
      expect([result.status, existsSync(path.join(root, 'download.log'))]).toEqual([0, false]);
    });
  });
});
