import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const mainCoverageDirectory = 'main-journey-coverage';
export const mainSummaryFile = 'journey-coverage-main.json';

const safeCommit = /^[0-9a-f]{40}$/;

export function isSafeCommit(commit) {
  return safeCommit.test(commit);
}
const safeFileName = /^apps\/web\/src\/[\w@$()[\]./+-]+$/;

function readSummary(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return;
  }
}

export function readMainJourneyCoverage(repositoryRoot) {
  const file = path.resolve(repositoryRoot, mainCoverageDirectory, mainSummaryFile);
  if (!existsSync(file)) {
    return;
  }
  const { commit, files = {} } = readSummary(file) ?? {};
  const safeFiles = Object.entries(files).filter(([name]) => safeFileName.test(name));
  if (!isSafeCommit(commit) || safeFiles.length === 0) {
    return;
  }
  return { commit, files: new Map(safeFiles) };
}

function isAncestor({ commit, descendant }) {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', commit, descendant], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function describeMainCommit({ commit, baseSha, subject }) {
  const short = commit.slice(0, 7);
  const start = subject ? `${subject} compared with` : 'Compared with';
  if (!baseSha || commit === baseSha) {
    return `${start} \`main\` at \`${short}\`.`;
  }
  const relation = isAncestor({ commit, descendant: baseSha }) ? "older than this PR's base" : "not in this PR's base";
  return `${start} \`main\` at \`${short}\`, which is ${relation} (\`${baseSha.slice(0, 7)}\`).`;
}
