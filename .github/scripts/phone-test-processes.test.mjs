import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { identityOf, startProcess, stopProcess } from './phone-test-processes.mjs';

describe('stopping a recorded process', () => {
  let directory;
  let started;
  let grandchildPid;

  function startSleepingTree() {
    return startProcess({
      name: 'tree',
      command: 'sh',
      args: ['-c', 'sleep 60 & echo $! > grandchild.pid; wait'],
      cwd: directory,
      env: process.env,
      logFile: path.join(directory, 'tree.log'),
    });
  }

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'phone-test-processes-'));
  });

  afterEach(async () => {
    await stopProcess(started);
    rmSync(directory, { recursive: true, force: true });
  });

  describe('when it is the process that was started', () => {
    let outcome;

    beforeEach(async () => {
      started = startSleepingTree();
      await sleep(300);
      grandchildPid = Number(readFileSync(path.join(directory, 'grandchild.pid'), 'utf8').trim());
      outcome = await stopProcess(started);
    });

    it('stops it', () => {
      expect(outcome).toBe('stopped');
    });

    it('leaves nothing running under that id', () => {
      expect(identityOf(started.pid)).toBeUndefined();
    });

    it('stops what it started too', () => {
      expect(identityOf(grandchildPid)).toBeUndefined();
    });
  });

  describe('when the id now belongs to a different process', () => {
    let outcome;

    beforeEach(async () => {
      started = startSleepingTree();
      outcome = await stopProcess({ pid: started.pid, identity: 'Thu Jan  1 00:00:00 1970' });
    });

    it('leaves it alone', () => {
      expect(outcome).toContain('left alone');
    });

    it('keeps it running', () => {
      expect(identityOf(started.pid)).toBe(started.identity);
    });
  });

  describe('when the process has already gone', () => {
    it('says so', async () => {
      started = startSleepingTree();
      await stopProcess(started);
      expect(await stopProcess(started)).toBe('already gone');
    });
  });
});
