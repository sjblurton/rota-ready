import { spawnSync } from 'node:child_process';

const codeFile = /\.(?:[cm]?[jt]s|[jt]sx)$/;
const testFile = /\.test\.|\/__test__\/|\.d\.ts$/;
const sourceFile = /^(?:apps|packages)\/[^/]+\/src\//;

export function isMeasuredFile(file) {
  return sourceFile.test(file) && codeFile.test(file) && !testFile.test(file) && !file.includes('/src/shadcn/');
}

export function isCiScript(file) {
  return file.startsWith('.github/scripts/') && !file.includes('.test.');
}

export function parseChangedLines(diff) {
  const changed = new Map();
  let file;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line === '+++ /dev/null' ? undefined : line.slice('+++ b/'.length);
    }
    const hunk = file && /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk) {
      continue;
    }
    const start = Number(hunk[1]);
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    const added = Array.from({ length: count }, (_, offset) => start + offset);
    if (added.length > 0) {
      changed.set(file, [...(changed.get(file) ?? []), ...added]);
    }
  }
  return changed;
}

export function readChangedLines({ repositoryRoot, baseSha, headSha }) {
  if (!baseSha || !headSha) {
    return;
  }
  const result = spawnSync(
    'git',
    ['-c', 'core.quotepath=off', 'diff', '--unified=0', '--no-color', '--no-ext-diff', `${baseSha}...${headSha}`],
    { cwd: repositoryRoot, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  if (result.status !== 0) {
    return;
  }
  return parseChangedLines(result.stdout);
}
