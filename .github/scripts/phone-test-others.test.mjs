import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { proxyScript } from './phone-test-config.mjs';
import { runningOtherPr } from './phone-test-others.mjs';
import { startProcess, stopProcess } from './phone-test-processes.mjs';
import { saveRecord } from './phone-test-records.mjs';

describe('runningOtherPr', () => {
  let stateDirectory;
  let started;

  function recordRunning(processes) {
    saveRecord({ stateDir: stateDirectory, pr: '900' }, { pr: '900', processes });
  }

  beforeEach(() => {
    stateDirectory = mkdtempSync(path.join(tmpdir(), 'phone-test-others-'));
    started = startProcess({
      name: 'web',
      command: 'sleep',
      args: ['60'],
      cwd: stateDirectory,
      env: process.env,
      logFile: path.join(stateDirectory, 'web.log'),
    });
  });

  afterEach(async () => {
    await stopProcess(started);
    rmSync(stateDirectory, { recursive: true, force: true });
  });

  describe('when another PR has a process still running', () => {
    beforeEach(() => {
      recordRunning([started]);
    });

    it('names that PR', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBe('900');
    });

    it('does not count the PR asking', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '900' })).toBeUndefined();
    });
  });

  describe('when another PR is recorded but its process is gone', () => {
    beforeEach(async () => {
      recordRunning([started]);
      await stopProcess(started);
    });

    it('is not counted', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBeUndefined();
    });
  });

  describe('when another PR is recorded with a process id that now belongs to something else', () => {
    beforeEach(() => {
      recordRunning([{ ...started, identity: `${started.identity}-old` }]);
    });

    it('is not counted', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBeUndefined();
    });
  });

  describe('when another PR is recorded with a process that never started', () => {
    beforeEach(() => {
      recordRunning([{ name: 'web' }]);
    });

    it('is not counted', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBeUndefined();
    });
  });

  describe('when a record file is corrupt', () => {
    let warn;

    beforeEach(() => {
      warn = vi.spyOn(process.stderr, 'write').mockImplementation(() => {});
      writeFileSync(path.join(stateDirectory, 'pr-5.json'), '{oops');
      recordRunning([started]);
    });

    afterEach(() => {
      warn.mockRestore();
    });

    it('still finds the running PR', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBe('900');
    });

    it('warns, naming the file', () => {
      runningOtherPr({ stateDir: stateDirectory, pr: '895' });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('pr-5.json'));
    });
  });

  describe('when nothing is recorded', () => {
    it('finds no other PR', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBeUndefined();
    });
  });
});

describe('proxyScript', () => {
  let base;
  let mainCheckout;
  let copy;
  const file = '.github/scripts/phone-test-proxy.mjs';
  const env = {
    PATH: process.env.PATH,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_AUTHOR_NAME: 'test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };

  function git(...arguments_) {
    execFileSync('git', arguments_, { cwd: copy, env, stdio: 'ignore' });
  }

  function commit({ name, contents }) {
    writeFileSync(path.join(copy, name), contents);
    git('add', '--all');
    git('commit', '--message', name);
  }

  function chosen() {
    return proxyScript({ repoRoot: mainCheckout, worktreeDirectory: copy, env });
  }

  beforeEach(() => {
    base = mkdtempSync(path.join(tmpdir(), 'phone-test-proxy-path-'));
    mainCheckout = path.join(base, 'main');
    copy = path.join(base, 'copy');
    mkdirSync(path.join(copy, '.github/scripts'), { recursive: true });
    git('init', '--initial-branch=pr');
    commit({ name: file, contents: 'old' });
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  });

  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  });

  describe('when the PR changes the proxy', () => {
    it('uses the PR copy', () => {
      commit({ name: file, contents: 'new' });
      expect(chosen()).toBe(path.join(copy, file));
    });
  });

  describe('when the PR leaves the proxy alone', () => {
    it('uses main', () => {
      commit({ name: 'app.txt', contents: 'a change' });
      expect(chosen()).toBe(path.join(mainCheckout, file));
    });
  });

  describe('when main has changed the proxy since the PR branched', () => {
    it('uses main, so the PR gets the current one', () => {
      git('checkout', '-b', 'main');
      commit({ name: file, contents: 'newer' });
      git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      git('checkout', 'pr');
      commit({ name: 'app.txt', contents: 'a change' });
      expect(chosen()).toBe(path.join(mainCheckout, file));
    });
  });

  describe('when the PR copy has no proxy', () => {
    it('uses main', () => {
      rmSync(path.join(copy, file));
      expect(chosen()).toBe(path.join(mainCheckout, file));
    });
  });
});
