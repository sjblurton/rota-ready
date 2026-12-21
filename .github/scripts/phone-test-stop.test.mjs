import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { identityOf, startProcess, stopProcess } from './phone-test-processes.mjs';
import { readRecord, saveRecord } from './phone-test-records.mjs';
import { stopPhoneTest } from './phone-test-stop.mjs';

function bootOf(identity) {
  return identity.slice(0, identity.indexOf('/'));
}

describe('stopPhoneTest', () => {
  let stateDirectory;
  let started;
  let result;

  function recordWithIdentity(identity) {
    saveRecord({ stateDir: stateDirectory, pr: '7' }, { pr: '7', processes: [{ ...started, identity }] });
  }

  beforeEach(() => {
    stateDirectory = mkdtempSync(path.join(tmpdir(), 'phone-test-stop-'));
    started = startProcess({
      name: 'api',
      command: 'sleep',
      args: ['60'],
      cwd: stateDirectory,
      env: process.env,
      logFile: path.join(stateDirectory, 'api.log'),
    });
  });

  afterEach(async () => {
    await stopProcess(started);
    rmSync(stateDirectory, { recursive: true, force: true });
  });

  describe('when a recorded process id now belongs to something else', () => {
    beforeEach(async () => {
      recordWithIdentity(`${bootOf(started.identity)}/1`);
      result = await stopPhoneTest({ pr: '7', stateDir: stateDirectory, repoRoot: stateDirectory, env: process.env });
    });

    it('does not finish', () => {
      expect(result.isStopped).toBe(false);
    });

    it('keeps the record', () => {
      expect(readRecord({ stateDir: stateDirectory, pr: '7' })).toBeDefined();
    });

    it('does not touch the process', () => {
      expect(identityOf(started.pid)).toBe(started.identity);
    });

    it('tells the Owner what to run next', () => {
      expect(result.lines.join('\n')).toContain('pnpm phone-test:stop 7 --forget');
    });
  });

  describe('when the Owner forgets such a process', () => {
    beforeEach(async () => {
      recordWithIdentity(`${bootOf(started.identity)}/1`);
      result = await stopPhoneTest({
        pr: '7',
        stateDir: stateDirectory,
        repoRoot: stateDirectory,
        env: process.env,
        shouldForgetOthers: true,
      });
    });

    it('finishes', () => {
      expect(result.isStopped).toBe(true);
    });

    it('removes the record', () => {
      expect(existsSync(path.join(stateDirectory, 'pr-7.json'))).toBe(false);
    });

    it('still does not touch the process', () => {
      expect(identityOf(started.pid)).toBe(started.identity);
    });
  });

  describe('when the recorded process is the one that was started', () => {
    beforeEach(async () => {
      recordWithIdentity(started.identity);
      result = await stopPhoneTest({ pr: '7', stateDir: stateDirectory, repoRoot: stateDirectory, env: process.env });
    });

    it('finishes', () => {
      expect(result.isStopped).toBe(true);
    });

    it('stops the process', () => {
      expect(identityOf(started.pid)).toBeUndefined();
    });
  });

  describe('when nothing is recorded', () => {
    it('says so and finishes', async () => {
      writeFileSync(path.join(stateDirectory, 'unrelated'), '');
      expect(
        await stopPhoneTest({ pr: '8', stateDir: stateDirectory, repoRoot: stateDirectory, env: process.env }),
      ).toEqual({
        isStopped: true,
        lines: ['Nothing is recorded as running for PR 8.'],
      });
    });
  });
});
