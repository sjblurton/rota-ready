import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { identityOf, startProcess, stopProcess } from './phone-test-processes.mjs';

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

describe('stopping a recorded process', () => {
  let directory;
  let started;
  let childPid;

  function start(script) {
    started = startProcess({
      name: 'tree',
      command: 'sh',
      args: ['-c', script],
      cwd: directory,
      env: process.env,
      logFile: path.join(directory, 'tree.log'),
    });
    return started;
  }

  async function readChildPid() {
    await sleep(300);
    childPid = Number(readFileSync(path.join(directory, 'child.pid'), 'utf8').trim());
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
      start('sleep 60 & echo $! > child.pid; wait');
      await readChildPid();
      outcome = await stopProcess(started);
    });

    it('stops it', () => {
      expect(outcome).toBe('stopped');
    });

    it('stops what it started too', () => {
      expect(isAlive(childPid)).toBe(false);
    });
  });

  describe('when the leader has gone but a child is still running', () => {
    let outcome;

    beforeEach(async () => {
      start('sleep 60 & echo $! > child.pid; exit 0');
      await readChildPid();
      outcome = await stopProcess(started);
    });

    it('stops the child', () => {
      expect(isAlive(childPid)).toBe(false);
    });

    it('says it stopped something', () => {
      expect(outcome).toBe('stopped');
    });
  });

  describe('when the processes ignore the polite stop', () => {
    let outcome;

    beforeEach(async () => {
      start('trap "" TERM; sleep 60 & echo $! > child.pid; wait');
      await readChildPid();
      outcome = await stopProcess(started);
    });

    it('stops them anyway', () => {
      expect(outcome).toBe('stopped');
    });

    it('leaves no child running', () => {
      expect(isAlive(childPid)).toBe(false);
    });
  });

  describe('when the id now belongs to a different process', () => {
    let outcome;

    beforeEach(async () => {
      start('sleep 60');
      outcome = await stopProcess({
        pid: started.pid,
        identity: `${started.identity.slice(0, started.identity.indexOf('/'))}/1`,
      });
    });

    it('leaves it alone', () => {
      expect(outcome).toContain('left alone');
    });

    it('keeps it running', () => {
      expect(identityOf(started.pid)).toBe(started.identity);
    });
  });

  describe('when the computer has restarted since it was recorded', () => {
    it('says it is gone and leaves a process with that id alone', async () => {
      start('sleep 60');
      const outcome = await stopProcess({ pid: started.pid, identity: 'another-boot/1' });
      expect([outcome, identityOf(started.pid)]).toEqual(['already gone', started.identity]);
    });
  });

  describe('when the process has already gone', () => {
    it('says so', async () => {
      start('sleep 60');
      await stopProcess(started);
      expect(await stopProcess(started)).toBe('already gone');
    });
  });
});
