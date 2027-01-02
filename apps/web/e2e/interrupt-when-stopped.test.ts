import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const playwright = createRequire(import.meta.url).resolve('@playwright/test/cli');
const helper = path.join(import.meta.dirname, 'interrupt-when-stopped.ts');

const server = `
require('node:http').createServer().listen(0, () => {
  require('node:fs').writeFileSync(process.argv[2], String(process.pid));
  console.log('listening');
});
`;

const config = `
import { defineConfig } from '@playwright/test';
import { interruptWhenStopped } from ${JSON.stringify(helper)};

if (!process.env.TEST_WORKER_INDEX) {
  interruptWhenStopped();
}

export default defineConfig({
  testDir: '.',
  testMatch: 'hangs.e2e.ts',
  reporter: 'line',
  webServer: { command: 'node server.cjs started-by-the-run', wait: { stdout: /listening/ } },
});
`;

const hangingTest = `
import { test } from '@playwright/test';

test('hangs', async () => {
  console.log('test started');
  await new Promise(() => {});
});
`;

function isRunning(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function printed(child: ChildProcessWithoutNullStreams, text: string) {
  let output = '';
  while (!output.includes(text)) {
    const [chunk] = await once(child.stdout, 'data');
    output += String(chunk);
  }
}

describe.each(['SIGTERM', 'SIGHUP'] as const)('a Playwright run stopped by %s', (signal) => {
  let folder: string;
  let someoneElses: ChildProcessWithoutNullStreams;
  let run: ChildProcessWithoutNullStreams;
  let startedByTheRun: number;

  beforeEach(async () => {
    folder = mkdtempSync(path.join(tmpdir(), 'stopped-run-'));
    symlinkSync(path.join(import.meta.dirname, '..', 'node_modules'), path.join(folder, 'node_modules'));
    writeFileSync(path.join(folder, 'server.cjs'), server);
    writeFileSync(path.join(folder, 'playwright.config.ts'), config);
    writeFileSync(path.join(folder, 'hangs.e2e.ts'), hangingTest);
    someoneElses = spawn('node', ['server.cjs', 'someone-elses'], { cwd: folder });
    await printed(someoneElses, 'listening');
    run = spawn('node', [playwright, 'test'], { cwd: folder });
    await printed(run, 'test started');
    startedByTheRun = Number(readFileSync(path.join(folder, 'started-by-the-run'), 'utf8'));
    run.kill(signal);
    await once(run, 'exit');
  }, 30_000);

  afterEach(() => {
    run.kill('SIGKILL');
    someoneElses.kill('SIGKILL');
    if (isRunning(startedByTheRun)) {
      process.kill(startedByTheRun, 'SIGKILL');
    }
    rmSync(folder, { recursive: true, force: true });
  });

  it('stops the server it started', async () => {
    await expect.poll(() => isRunning(startedByTheRun)).toBe(false);
  });

  it('leaves a server it did not start running', () => {
    expect(isRunning(Number(someoneElses.pid))).toBe(true);
  });
});
