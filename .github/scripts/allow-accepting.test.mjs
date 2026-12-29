import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'allow-accepting.sh');

describe('allow-accepting', () => {
  let folder;

  function allowAccepting(fakeGh) {
    writeFileSync(path.join(folder, 'gh'), `#!/usr/bin/env bash\n${fakeGh}\n`, { mode: 0o755 });
    return spawnSync('bash', [script], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${folder}:${process.env.PATH}`, REPO: 'owner/repo', PR: '7' },
    });
  }

  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'allow-accepting-'));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  describe('when the PR updates only packages', () => {
    it('allows the label', () => {
      expect(allowAccepting(String.raw`printf 'package.json\npnpm-lock.yaml\n'`).status).toBe(0);
    });
  });

  describe('when the PR changes something under .github/', () => {
    let result;

    beforeEach(() => {
      result = allowAccepting(String.raw`printf 'package.json\n.github/workflows/ci.yml\n'`);
    });

    it('refuses', () => {
      expect(result.status).toBe(1);
    });

    it('says what to do instead', () => {
      expect(result.stdout).toMatch(/\.github\/.*changed-screens.*apps\/web\/e2e\/__screens__/);
    });

    it("doesn't suggest a PR of your own, where the updated action would run before the push", () => {
      expect(result.stdout).not.toContain('PR of your own');
    });
  });

  describe("when the PR's files can't be read", () => {
    it('refuses', () => {
      expect(allowAccepting('exit 1').status).not.toBe(0);
    });
  });
});
