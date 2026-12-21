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

const escapes = { n: 10, t: 9, r: 13, b: 8, f: 12, v: 11, a: 7, '"': 34, '\\': 92 };

function unquote(quoted) {
  const bytes = [];
  const inner = quoted.slice(1, -1);
  for (let index = 0; index < inner.length; index += 1) {
    if (inner[index] !== '\\') {
      bytes.push(...Buffer.from(inner[index]));
      continue;
    }
    const octal = /^[0-7]{3}/.exec(inner.slice(index + 1));
    if (octal) {
      bytes.push(Number.parseInt(octal[0], 8));
      index += 3;
      continue;
    }
    bytes.push(escapes[inner[index + 1]] ?? inner.codePointAt(index + 1));
    index += 1;
  }
  return Buffer.from(bytes).toString('utf8');
}

function headerPath(header) {
  const raw = header.slice('+++ '.length).replace(/\t$/, '');
  if (raw === '/dev/null') {
    return;
  }
  const path = raw.startsWith('"') ? unquote(raw) : raw;
  return path.slice('b/'.length);
}

export function parseHunks(diff) {
  const hunks = new Map();
  let file;
  let remaining = { old: 0, added: 0 };
  for (const line of diff.split('\n')) {
    const isInHunk = remaining.old > 0 || remaining.added > 0;
    if (isInHunk) {
      remaining = {
        old: remaining.old - (line.startsWith('-') ? 1 : 0),
        added: remaining.added - (line.startsWith('+') ? 1 : 0),
      };
      continue;
    }
    if (line.startsWith('+++ ')) {
      file = headerPath(line);
      continue;
    }
    const hunk = file && /^@@ -\S+? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk) {
      continue;
    }
    const oldCount = /^@@ -\d+(?:,(\d+))? /.exec(line)[1];
    const newCount = hunk[2] === undefined ? 1 : Number(hunk[2]);
    remaining = { old: oldCount === undefined ? 1 : Number(oldCount), added: newCount };
    hunks.set(file, [...(hunks.get(file) ?? []), { newStart: Number(hunk[1]), newCount, oldCount: remaining.old }]);
  }
  return hunks;
}

export function parseChangedLines(diff) {
  const changed = new Map();
  for (const [file, hunks] of parseHunks(diff)) {
    const lines = hunks.flatMap(({ newStart, newCount }) =>
      Array.from({ length: newCount }, (_, offset) => newStart + offset),
    );
    if (lines.length > 0) {
      changed.set(file, lines);
    }
  }
  return changed;
}

export function headlineOf({ hunks, line }) {
  let shift = 0;
  for (const { newStart, newCount, oldCount } of hunks) {
    const isInside = newCount > 0 && line >= newStart && line < newStart + newCount;
    if (isInside) {
      return;
    }
    const isBefore = newCount > 0 ? newStart + newCount <= line : newStart < line;
    if (isBefore) {
      shift += newCount - oldCount;
    }
  }
  return line - shift;
}

function git({ repositoryRoot, gitArguments }) {
  const result = spawnSync('git', ['-c', 'core.quotepath=off', ...gitArguments], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  return result.status === 0 ? result.stdout : undefined;
}

const diffArguments = ['diff', '--unified=0', '--no-color', '--no-ext-diff'];

function readFromMergeCommit({ repositoryRoot, parents }) {
  const [merge, base, head] = parents;
  const diff = git({ repositoryRoot, gitArguments: [...diffArguments, base, merge] });
  const shift = git({ repositoryRoot, gitArguments: [...diffArguments, '--no-renames', head, merge] });
  if (diff === undefined || shift === undefined) {
    return;
  }
  const shifts = parseHunks(shift);
  return {
    changed: parseChangedLines(diff),
    headlineOf: ({ path, line }) => headlineOf({ hunks: shifts.get(path) ?? [], line }),
  };
}

export function readChangedLines({ repositoryRoot, baseSha, headSha }) {
  const parents = git({ repositoryRoot, gitArguments: ['rev-list', '--parents', '-n', '1', 'HEAD'] })
    ?.trim()
    .split(' ');
  if (parents?.length === 3) {
    return readFromMergeCommit({ repositoryRoot, parents });
  }
  if (!baseSha || !headSha) {
    return;
  }
  const diff = git({ repositoryRoot, gitArguments: [...diffArguments, `${baseSha}...${headSha}`] });
  if (diff === undefined) {
    return;
  }
  return { changed: parseChangedLines(diff), headlineOf: ({ line }) => line };
}
