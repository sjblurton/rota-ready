import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'browser-review.sh');

describe('when browser-review.sh is run', () => {
  let root;
  let env;

  function browserReview(...scriptArguments) {
    return spawnSync(script, scriptArguments, { cwd: root, encoding: 'utf8', env, timeout: 5000 });
  }

  beforeEach(() => {
    const made = mkdtempSync(path.join(tmpdir(), 'browser-review-script-'));
    root = realpathSync(made);
    const pnpm = path.join(root, 'pnpm');
    writeFileSync(pnpm, '#!/bin/sh\necho "$BROWSER_REVIEW_BRIEF $BROWSER_REVIEW_OUT"\necho "$@"\n');
    chmodSync(pnpm, 0o755);
    env = { ...process.env, XDG_RUNTIME_DIR: root, PATH: `${root}${path.delimiter}${process.env.PATH}` };
    delete env.ROTA_READY_IN_TURN;
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when given a brief and a folder', () => {
    let result;

    beforeEach(() => {
      writeFileSync(path.join(root, 'brief.json'), '{}');
      result = browserReview('brief.json', 'out');
    });

    it("runs the review on the journey's copy of the app, with full paths", () => {
      expect(result.stdout).toBe(
        `${root}/brief.json ${root}/out\n--filter @rota-ready/web exec playwright test -c playwright.browser-review.config.ts browser-review.review.ts\n`,
      );
    });
  });

  describe('when the brief does not exist', () => {
    let result;

    beforeEach(() => {
      result = browserReview('brief.json', 'out');
    });

    it('exits 2 without running anything', () => {
      expect([result.status, result.stdout]).toEqual([2, '']);
    });
  });
});
