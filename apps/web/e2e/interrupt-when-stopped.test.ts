import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const playwright = createRequire(import.meta.url).resolve('@playwright/test/cli');
const realConfig = path.join(import.meta.dirname, '..', 'playwright.config.ts');

const server = `
require('node:http').createServer().listen(0, () => {
  require('node:fs').writeFileSync(process.argv[2], String(process.pid));
  console.log('listening');
});
`;

const config = `
import { defineConfig } from '@playwright/test';
// Loaded only for what it does on the way in: the journey's own servers aren't used.
import ${JSON.stringify(realConfig)};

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

const signals = ['SIGTERM', 'SIGHUP'] as const;
const folders: string[] = [];
const runs: ChildProcessWithoutNullStreams[] = [];
const startedByARun = new Map<NodeJS.Signals, number>();
let someoneElses: ChildProcessWithoutNullStreams;

function newFolder() {
  const folder = mkdtempSync(path.join(tmpdir(), 'stopped-run-'));
  folders.push(folder);
  symlinkSync(path.join(import.meta.dirname, '..', 'node_modules'), path.join(folder, 'node_modules'));
  // The real config awaits as it loads, which only an ES module may import.
  writeFileSync(path.join(folder, 'package.json'), '{ "type": "module" }');
  writeFileSync(path.join(folder, 'server.cjs'), server);
  writeFileSync(path.join(folder, 'playwright.config.ts'), config);
  writeFileSync(path.join(folder, 'hangs.e2e.ts'), hangingTest);
  return folder;
}

async function stopARun(signal: NodeJS.Signals) {
  const folder = newFolder();
  const { E2E_RUN_CONFIGURED: _notYet, ...ownEnv } = process.env;
  // The real config refuses to load without a database address, and nothing here connects to it.
  const env = { ...ownEnv, DATABASE_URL: 'postgresql://nobody@127.0.0.1:1/none' };
  const run = spawn('node', [playwright, 'test'], { cwd: folder, env });
  runs.push(run);
  await printed(run, 'test started');
  const serverPid = readFileSync(path.join(folder, 'started-by-the-run'), 'utf8');
  startedByARun.set(signal, Number(serverPid));
  run.kill(signal);
  await once(run, 'exit');
}

// Starting Playwright is nearly all this file costs, so the runs start together, once.
beforeAll(async () => {
  someoneElses = spawn('node', ['server.cjs', 'someone-elses'], { cwd: newFolder() });
  await printed(someoneElses, 'listening');
  const stopping = signals.map((signal) => stopARun(signal));
  await Promise.all(stopping);
}, 30_000);

afterAll(() => {
  for (const child of [...runs, someoneElses]) {
    child.kill('SIGKILL');
  }
  for (const pid of startedByARun.values()) {
    if (isRunning(pid)) {
      process.kill(pid, 'SIGKILL');
    }
  }
  for (const folder of folders) {
    rmSync(folder, { recursive: true, force: true });
  }
});

describe.each(signals)('a Playwright run stopped by %s', (signal) => {
  it('stops the server it started', async () => {
    await expect.poll(() => isRunning(Number(startedByARun.get(signal)))).toBe(false);
  });
});

describe('a server no stopped run started', () => {
  it('is left running', () => {
    expect(isRunning(Number(someoneElses.pid))).toBe(true);
  });
});
