import { existsSync, readdirSync, readFileSync } from 'node:fs';

export function hasProc() {
  return existsSync('/proc/self/stat');
}

function sessionFields(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ', 4);
    const [groupId, sessionId] = fields.slice(2);
    return { pid: Number(pid), groupId: Number(groupId), sessionId: Number(sessionId) };
  } catch {
    return;
  }
}

export function membersOfSession(sessionId) {
  return readdirSync('/proc')
    .filter((entry) => /^\d+$/.test(entry))
    .map((entry) => sessionFields(entry))
    .filter((fields) => fields?.sessionId === sessionId);
}
