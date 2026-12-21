import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export function isSafeFileName(path) {
  return safeFileName.test(path);
}

const safeFileName = /^(apps|packages)\/[\w-]+\/[\w@$()[\]./+-]+$/;

export const packages = [
  { name: 'API', dir: 'apps/api' },
  { name: 'Shared', dir: 'packages/shared' },
  { name: 'ESLint config', dir: 'packages/eslint-config' },
];

function readSummary({ repositoryRoot, directory }) {
  const file = path.resolve(repositoryRoot, directory, 'coverage/coverage-summary.json');
  if (!existsSync(file)) {
    return;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return;
  }
}

export function readPackageSummaries(repositoryRoot) {
  return packages.map((measuredPackage) => ({
    ...measuredPackage,
    summary: readSummary({ repositoryRoot, directory: measuredPackage.dir }),
  }));
}

function repositoryPath({ file, dir }) {
  if (file.startsWith(`${dir}/`)) {
    return file;
  }
  const index = file.indexOf(`/${dir}/`);
  if (index === -1) {
    return;
  }
  return file.slice(index + 1);
}

export function packageFiles({ summary, dir }) {
  const files = new Map();
  for (const [file, { lines, branches }] of Object.entries(summary)) {
    const path = file === 'total' ? undefined : repositoryPath({ file, dir });
    if (path && safeFileName.test(path)) {
      files.set(path, { lines, branches });
    }
  }
  return files;
}
