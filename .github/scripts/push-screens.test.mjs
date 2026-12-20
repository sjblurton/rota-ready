import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'push-screens.sh');

describe('push-screens', () => {
  let repository;
  let output;

  function git(...gitArguments) {
    return spawnSync('git', gitArguments, { cwd: repository, encoding: 'utf8' });
  }

  function pushScreens(env) {
    return spawnSync(script, ['screens'], {
      cwd: repository,
      encoding: 'utf8',
      env: {
        ...process.env,
        GITHUB_OUTPUT: output,
        IS_FORK: 'false',
        BRANCH: 'dependabot/npm_and_yarn/x',
        REPOSITORY: 'owner/repo',
        ...env,
      },
    });
  }

  beforeEach(() => {
    repository = mkdtempSync(path.join(tmpdir(), 'push-screens-'));
    output = path.join(repository, 'output.txt');
    git('init', '-q');
    git('config', 'user.name', 'Someone');
    git('config', 'user.email', 'someone@example.com');
    mkdirSync(path.join(repository, 'screens'));
    writeFileSync(path.join(repository, 'screens', 'home.png'), 'before');
    git('add', '.');
    git('commit', '-q', '-m', 'first');
    writeFileSync(path.join(repository, 'screens', 'home.png'), 'after');
  });

  afterEach(() => {
    rmSync(repository, { recursive: true, force: true });
  });

  describe("when a Dependabot PR's run has no SCREENS_PUSH_TOKEN and a screen changed", () => {
    let result;

    beforeEach(() => {
      result = pushScreens({ TOKEN: '' });
    });

    it('passes', () => {
      expect(result.status).toBe(0);
    });

    it('says why nothing was pushed', () => {
      expect(readFileSync(output, 'utf8')).toBe('outcome=no-token\n');
    });

    it('commits nothing', () => {
      expect(git('rev-list', '--count', 'HEAD').stdout.trim()).toBe('1');
    });
  });

  describe('when no screen changed', () => {
    it('passes without asking for the token', () => {
      writeFileSync(path.join(repository, 'screens', 'home.png'), 'before');
      const result = pushScreens({ TOKEN: '' });
      expect([result.status, readFileSync(output, 'utf8')]).toEqual([0, 'outcome=unchanged\n']);
    });
  });
});
