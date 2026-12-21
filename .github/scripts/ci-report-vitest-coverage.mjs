import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const packages = [
  { name: 'API', subject: 'the API', dir: 'apps/api' },
  { name: 'Shared', subject: 'Shared', dir: 'packages/shared' },
  { name: 'ESLint config', subject: 'ESLint config', dir: 'packages/eslint-config' },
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

export function coverageByFile({ repositoryRoot, summaries }) {
  const byFile = new Map();
  for (const { summary = {} } of summaries) {
    for (const [file, metrics] of Object.entries(summary)) {
      if (file !== 'total') {
        byFile.set(path.relative(repositoryRoot, file), metrics);
      }
    }
  }
  return byFile;
}
