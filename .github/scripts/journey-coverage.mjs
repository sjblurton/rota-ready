import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const journeyCoverageDir = 'apps/web/journey-coverage';

function toRepoPath(path) {
  const withoutRouteSplit = path.replace(/tsr-split=.*$/, '');
  return withoutRouteSplit.startsWith('apps/web/') ? withoutRouteSplit : `apps/web/${withoutRouteSplit}`;
}

function biggerFile(first, second) {
  return second.lines.total > first.lines.total ? second : first;
}

function sumMetric(files, metric) {
  const covered = files.reduce((sum, file) => sum + file[metric].covered, 0);
  const total = files.reduce((sum, file) => sum + file[metric].total, 0);
  return { covered, total };
}

function readIncompleteNotes(repoRoot) {
  const file = resolve(repoRoot, journeyCoverageDir, 'incomplete.txt');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean);
}

export function readJourneyCoverage(repoRoot) {
  const file = resolve(repoRoot, journeyCoverageDir, 'coverage-summary.json');
  if (!existsSync(file)) return undefined;
  try {
    const summary = JSON.parse(readFileSync(file, 'utf8'));
    const files = new Map();
    for (const [path, metrics] of Object.entries(summary)) {
      if (!/^(apps\/web\/)?src\//.test(path)) continue;
      const repoPath = toRepoPath(path);
      const earlier = files.get(repoPath);
      files.set(repoPath, earlier ? biggerFile(earlier, metrics) : metrics);
    }
    if (files.size === 0) return undefined;
    const all = [...files.values()];
    return {
      files,
      lines: sumMetric(all, 'lines'),
      branches: sumMetric(all, 'branches'),
      incomplete: readIncompleteNotes(repoRoot),
    };
  } catch {
    return undefined;
  }
}

export function filesWithNoLineRun(files) {
  return [...files]
    .filter(([, metrics]) => metrics.lines.total > 0 && metrics.lines.covered === 0)
    .map(([path]) => path)
    .sort();
}
