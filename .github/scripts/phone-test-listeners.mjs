import { existsSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { membersOfSession } from './phone-test-proc.mjs';

const LISTENING = '0A';

function listeningInodes(port) {
  const hexPort = port.toString(16).toUpperCase().padStart(4, '0');
  const inodes = new Set();
  for (const table of ['/proc/net/tcp', '/proc/net/tcp6']) {
    if (!existsSync(table)) {
      continue;
    }
    for (const line of readFileSync(table, 'utf8').split('\n').slice(1)) {
      const fields = line.trim().split(/\s+/);
      if (fields[1]?.endsWith(`:${hexPort}`) && fields[3] === LISTENING) {
        inodes.add(fields[9]);
      }
    }
  }
  return inodes;
}

function socketInodesOf(pid) {
  try {
    return readdirSync(`/proc/${pid}/fd`)
      .map((descriptor) => /^socket:\[(\d+)\]$/.exec(readlinkSync(`/proc/${pid}/fd/${descriptor}`))?.[1])
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function isPortOwnedBySession({ port, sessionId }) {
  if (!existsSync('/proc/net/tcp')) {
    return true;
  }
  const inodes = listeningInodes(port);
  return membersOfSession(sessionId).some(({ pid }) => socketInodesOf(pid).some((inode) => inodes.has(inode)));
}
