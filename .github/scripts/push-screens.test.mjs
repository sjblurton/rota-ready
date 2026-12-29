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

  describe('when a PR has no SCREENS_PUSH_TOKEN and a screen changed', () => {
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

  describe('when a dependency update changed a screen and added a help picture', () => {
    let result;

    beforeEach(() => {
      mkdirSync(path.join(repository, 'screens', 'help'));
      writeFileSync(path.join(repository, 'screens', 'help', 'step-1.png'), 'new');
      result = pushScreens({ TOKEN: 'token', NEEDS_ACCEPTING: 'true', RUN_URL: 'https://example.com/run/1' });
    });

    it('fails', () => {
      expect(result.status).toBe(1);
    });

    it('names the pictures, where to see them and how to accept them', () => {
      expect(result.stdout).toMatch(
        /help\/step-1, home\..*https:\/\/example\.com\/run\/1.*add the accept-screens label/,
      );
    });

    it('says they need accepting', () => {
      expect(readFileSync(output, 'utf8')).toBe('outcome=needs-accepting\n');
    });

    it('commits nothing', () => {
      expect(git('rev-list', '--count', 'HEAD').stdout.trim()).toBe('1');
    });
  });

  describe("when a Dependabot PR's pictures are accepted", () => {
    let remote;

    beforeEach(() => {
      remote = mkdtempSync(path.join(tmpdir(), 'push-screens-remote-'));
      spawnSync('git', ['init', '-q', '--bare', remote]);
      pushScreens({
        TOKEN: 'token',
        GIT_CONFIG_COUNT: '1',
        GIT_CONFIG_KEY_0: `url.${remote}.insteadOf`,
        GIT_CONFIG_VALUE_0: 'https://x-access-token:token@github.com/owner/repo.git',
      });
    });

    afterEach(() => {
      rmSync(remote, { recursive: true, force: true });
    });

    it('pushes a commit that Dependabot may rebase over', () => {
      const message = spawnSync('git', ['log', '-1', '--format=%B', 'dependabot/npm_and_yarn/x'], {
        cwd: remote,
        encoding: 'utf8',
      });
      expect(message.stdout.trim()).toBe('test(screens): update the key screens CI took\n\n[dependabot skip]');
    });
  });

  describe("when a screen changed again on CI's own screens commit of a dependency update", () => {
    let result;

    beforeEach(() => {
      git(
        '-c',
        'user.email=41898282+github-actions[bot]@users.noreply.github.com',
        'commit',
        '-q',
        '--allow-empty',
        '-m',
        'screens',
      );
      result = pushScreens({ NEEDS_ACCEPTING: 'true', RUN_URL: 'https://example.com/run/1' });
    });

    it('fails', () => {
      expect(result.status).toBe(1);
    });

    it('says the screen is unstable rather than asking for the label', () => {
      expect([readFileSync(output, 'utf8'), result.stdout.includes('accept-screens')]).toEqual([
        'outcome=repeat\n',
        false,
      ]);
    });
  });

  describe('when a dependency update changed no screen', () => {
    it('passes', () => {
      writeFileSync(path.join(repository, 'screens', 'home.png'), 'before');
      const result = pushScreens({ NEEDS_ACCEPTING: 'true' });
      expect([result.status, readFileSync(output, 'utf8')]).toEqual([0, 'outcome=unchanged\n']);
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
