import { execFileSync, spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync } from 'node:fs';
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';

const GRACE_MS = 3000;
const POLL_MS = 100;

function bootId() {
  try {
    return readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
  } catch {
    return 'no-boot-id';
  }
}

function readStat(pid) {
  try {
    return readFileSync(`/proc/${pid}/stat`, 'utf8');
  } catch {
    return '';
  }
}

function startTicks(pid) {
  const stat = readStat(pid);
  return /^(?:\S+ ){19}(\S+)/.exec(stat.slice(stat.lastIndexOf(')') + 2))?.[1];
}

function startedAtByPs(pid) {
  try {
    return execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], {
      encoding: 'utf8',
      env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

export function identityOf(pid) {
  const ticks = startTicks(pid) ?? startedAtByPs(pid);
  if (!ticks) {
    return;
  }
  return `${bootId()}/${ticks}`;
}

function isGroupAlive(pid) {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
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

async function waitUntilGroupGone(pid) {
  const deadline = Date.now() + GRACE_MS;
  while (isGroupAlive(pid) && Date.now() < deadline) {
    await sleep(POLL_MS);
  }
  return !isGroupAlive(pid);
}

export async function stopProcess({ pid, identity }) {
  if (identity.slice(0, identity.indexOf('/')) !== bootId()) {
    return 'already gone';
  }
  const current = identityOf(pid);
  if (current !== undefined && current !== identity) {
    return 'left alone, the process id belongs to something else now';
  }
  if (!isGroupAlive(pid)) {
    return 'already gone';
  }
  process.kill(-pid, 'SIGTERM');
  if (await waitUntilGroupGone(pid)) {
    return 'stopped';
  }
  process.kill(-pid, 'SIGKILL');
  if (await waitUntilGroupGone(pid)) {
    return 'stopped';
  }
  return 'still running';
}
