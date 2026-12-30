import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-gif.sh');

describe('pr-gif', () => {
  let root;
  let env;

  function prGif(...scriptArguments) {
    return spawnSync(script, scriptArguments, { cwd: root, encoding: 'utf8', env, timeout: 5000 });
  }

  beforeEach(() => {
    const made = mkdtempSync(path.join(tmpdir(), 'pr-gif-'));
    root = realpathSync(made);
    const pnpm = path.join(root, 'pnpm');
    writeFileSync(pnpm, '#!/bin/sh\necho "$E2E_GIFS"\necho "$@"\n');
    chmodSync(pnpm, 0o755);
    env = { ...process.env, XDG_RUNTIME_DIR: root, PATH: `${root}${path.delimiter}${process.env.PATH}` };
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when given a folder and a journey file', () => {
    let result;

    beforeEach(() => {
      result = prGif('gifs', 'e2e/staff.e2e.ts', '--workers=2');
    });

    it('runs that journey, recording into the folder as a full path', () => {
      expect(result.stdout).toBe(
        `${path.join(root, 'gifs')}\n--filter @rota-ready/web e2e:isolated e2e/staff.e2e.ts --workers=2\n`,
      );
    });
  });

  describe('when no journey file is named', () => {
    let result;

    beforeEach(() => {
      result = prGif('gifs');
    });

    it('exits 2 without running anything', () => {
      expect([result.status, result.stdout]).toEqual([2, '']);
    });
  });
});
