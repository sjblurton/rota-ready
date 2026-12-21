import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isPortOwnedBySession } from './phone-test-listeners.mjs';
import { startProcess, stopProcess } from './phone-test-processes.mjs';
import { pickFreePorts } from './phone-test-run.mjs';

const LISTENER = "require('node:http').createServer().listen(Number(process.argv[1]), '127.0.0.1')";

describe('isPortOwnedBySession', () => {
  let directory;
  let started;
  let port;
  let imposter;

  async function waitUntilListening() {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (isPortOwnedBySession({ port, sessionId: started.pid })) {
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  beforeEach(async () => {
    directory = mkdtempSync(path.join(tmpdir(), 'phone-test-listeners-'));
    [port] = await pickFreePorts(1);
    started = startProcess({
      name: 'server',
      command: 'sh',
      args: ['-c', `node -e "${LISTENER}" ${port}; wait`],
      cwd: directory,
      env: process.env,
      logFile: path.join(directory, 'server.log'),
    });
    await waitUntilListening();
  });

  afterEach(async () => {
    imposter?.close();
    await stopProcess(started);
    rmSync(directory, { recursive: true, force: true });
  });

  describe('when the session started the listener', () => {
    it('is owned', () => {
      expect(isPortOwnedBySession({ port, sessionId: started.pid })).toBe(true);
    });
  });

  describe('when another session is asked about the same port', () => {
    it('is not owned', () => {
      expect(isPortOwnedBySession({ port, sessionId: process.pid })).toBe(false);
    });
  });

  describe('when something outside the session listens on the port', () => {
    beforeEach(async () => {
      [port] = await pickFreePorts(1);
      imposter = createServer();
      await new Promise((resolve) => imposter.listen(port, '127.0.0.1', resolve));
    });

    it('is not owned', () => {
      expect(isPortOwnedBySession({ port, sessionId: started.pid })).toBe(false);
    });
  });
});
