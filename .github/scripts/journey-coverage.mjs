import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

export const journeyCoverageDir = 'apps/web/journey-coverage';
const webSourceDir = 'apps/web/src';
const notCounted = /(^|\/)(shadcn\/|routeTree\.gen\.ts$|[^/]+\.d\.ts$|[^/]+\.test\.tsx?$)/;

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
    return { files, lines: sumMetric(all, 'lines'), branches: sumMetric(all, 'branches') };
  } catch {
    return undefined;
  }
}

function listSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listSourceFiles(path) : [path];
  });
}

const runtimeExport =
  /^export\s+(?:async\s+)?(?:const|let|var|function|class|enum|default)\b|^export\s+\*|^export\s+\{(?!\s*type\b)/m;

function holdsOnlyTypes(file) {
  return !runtimeExport.test(readFileSync(file, 'utf8'));
}

export function filesTheJourneyNeverLoaded(repoRoot, loaded) {
  const sourceDir = resolve(repoRoot, webSourceDir);
  if (!existsSync(sourceDir)) return [];
  return listSourceFiles(sourceDir)
    .map((path) => relative(repoRoot, path))
    .filter((path) => /\.tsx?$/.test(path) && !notCounted.test(path) && !loaded.has(path))
    .filter((path) => !holdsOnlyTypes(resolve(repoRoot, path)))
    .sort();
}
