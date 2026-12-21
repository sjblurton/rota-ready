import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const testFile = /\.(test|e2e)\.[cm]?[jt]sx?$/;
const sourceFile = /^(apps\/(api|web)|packages\/[^/]+)\/src\/.+\.tsx?$/;
const notCounted = /(^|\/)(shadcn\/|routeTree\.gen\.ts$|generated\/|[^/]+\.d\.ts$|[^/]+\.test\.tsx?$)/;
const runtimeExport =
  /^export\s+(?:async\s+)?(?:const|let|var|function|class|enum|default)\b|^export\s+\*|^export\s+\{(?!\s*type\b)/m;

export function addedFiles({ baseRef }) {
  try {
    return execFileSync('git', ['diff', '--name-only', '--diff-filter=A', `${baseRef}...HEAD`], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
  } catch {
    return;
  }
}

export function addedTestFiles({ added }) {
  return added.filter((file) => testFile.test(file));
}

function holdsRuntimeCode({ repositoryRoot, file }) {
  const absolute = path.resolve(repositoryRoot, file);
  return existsSync(absolute) && runtimeExport.test(readFileSync(absolute, 'utf8'));
}

function hasNoLineRun(metrics) {
  return metrics.lines.total > 0 && metrics.lines.covered === 0;
}

export function isCountedSource(file) {
  return sourceFile.test(file) && !notCounted.test(file);
}

function hasUnitTestBeside({ added, file }) {
  const withoutExtension = file.replace(/\.tsx?$/, '');
  return added.includes(`${withoutExtension}.test.ts`) || added.includes(`${withoutExtension}.test.tsx`);
}

export function isWebFileToJudge({ added, file }) {
  return file.startsWith('apps/web/') && isCountedSource(file) && !hasUnitTestBeside({ added, file });
}

function isWithoutTest({ repositoryRoot, file, fileCoverage, isWebMeasured }) {
  const metrics = fileCoverage.get(file);
  if (!file.startsWith('apps/web/')) {
    return Boolean(metrics) && hasNoLineRun(metrics);
  }
  if (!isWebMeasured) {
    return false;
  }
  if (!metrics) {
    return holdsRuntimeCode({ repositoryRoot, file });
  }
  return hasNoLineRun(metrics);
}

export function addedFilesWithoutTests({ added, repositoryRoot, fileCoverage, isWebMeasured }) {
  return added
    .filter((file) => isCountedSource(file) && (!file.startsWith('apps/web/') || isWebFileToJudge({ added, file })))
    .filter((file) => isWithoutTest({ repositoryRoot, file, fileCoverage, isWebMeasured }));
}
