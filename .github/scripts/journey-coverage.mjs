import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const journeyCoverageDirectory = 'apps/web/journey-coverage';

function toRepositoryPath(path) {
  const withoutRouteSplit = path.replace(/tsr-split=.*$/, '');
  return withoutRouteSplit.startsWith('apps/web/') ? withoutRouteSplit : `apps/web/${withoutRouteSplit}`;
}

function biggerFile(first, second) {
  return second.lines.total > first.lines.total ? second : first;
}

export function sumMetric(files, metric) {
  const covered = files.reduce((sum, file) => sum + file[metric].covered, 0);
  const total = files.reduce((sum, file) => sum + file[metric].total, 0);
  return { covered, total };
}

function readIncompleteNotes(repositoryRoot) {
  const file = path.resolve(repositoryRoot, journeyCoverageDirectory, 'incomplete.txt');
  if (!existsSync(file)) {
    return [];
  }
  return readFileSync(file, 'utf8').split('\n').filter(Boolean);
}

function coverageOf(repositoryRoot, file) {
  const summary = JSON.parse(readFileSync(file, 'utf8'));
  const files = new Map();
  for (const [path, metrics] of Object.entries(summary)) {
    if (!/^(apps\/web\/)?src\//.test(path)) {
      continue;
    }
    const repositoryPath = toRepositoryPath(path);
    const earlier = files.get(repositoryPath);
    files.set(repositoryPath, earlier ? biggerFile(earlier, metrics) : metrics);
  }
  if (files.size === 0) {
    return;
  }
  const all = [...files.values()];
  return {
    files,
    lines: sumMetric(all, 'lines'),
    branches: sumMetric(all, 'branches'),
    incomplete: readIncompleteNotes(repositoryRoot),
  };
}

export function readJourneyCoverage(repositoryRoot) {
  const file = path.resolve(repositoryRoot, journeyCoverageDirectory, 'coverage-summary.json');
  if (!existsSync(file)) {
    return;
  }
  try {
    return coverageOf(repositoryRoot, file);
  } catch {
    return;
  }
}

export function filesWithNoLineRun(files) {
  return [...files]
    .filter(([, metrics]) => metrics.lines.total > 0 && metrics.lines.covered === 0)
    .map(([path]) => path)
    .toSorted();
}
