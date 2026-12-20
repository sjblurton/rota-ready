import { execFileSync, spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';

const GRACE_MS = 5000;
const POLL_MS = 100;

function startedAt(pid) {
  try {
    return execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return '';
  }
}

export function identityOf(pid) {
  const started = startedAt(pid).trim();
  if (started === '') {
    return;
  }
  return started;
}

export function startProcess({ name, command, args, cwd, env, logFile }) {
  const log = openSync(logFile, 'w', 0o600);
  const child = spawn(command, args, { cwd, env, detached: true, stdio: ['ignore', log, log] });
  closeSync(log);
  child.on('error', () => {});
  child.unref();
  const identity = child.pid === undefined ? undefined : identityOf(child.pid);
  if (identity === undefined) {
    throw new Error(`${name} did not start`);
  }
  return { name, pid: child.pid, identity };
}

async function waitUntilGone(pid) {
  const deadline = Date.now() + GRACE_MS;
  while (identityOf(pid) !== undefined && Date.now() < deadline) {
    await sleep(POLL_MS);
  }
  return identityOf(pid) === undefined;
}

export async function stopProcess({ pid, identity }) {
  const current = identityOf(pid);
  if (current === undefined) {
    return 'already gone';
  }
  if (current !== identity) {
    return 'left alone, the process id belongs to something else now';
  }
  process.kill(-pid, 'SIGTERM');
  if (await waitUntilGone(pid)) {
    return 'stopped';
  }
  process.kill(-pid, 'SIGKILL');
  return (await waitUntilGone(pid)) ? 'stopped' : 'still running';
}
