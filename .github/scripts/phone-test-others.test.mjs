import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

  describe('when nothing is recorded', () => {
    it('finds no other PR', () => {
      expect(runningOtherPr({ stateDir: stateDirectory, pr: '895' })).toBeUndefined();
    });
  });
});

describe('proxyScript', () => {
  it('is inside the PR copy', () => {
    expect(proxyScript({ worktreeDirectory: '/work/rota-ready-phone-895' })).toBe(
      '/work/rota-ready-phone-895/.github/scripts/phone-test-proxy.mjs',
    );
  });
});
