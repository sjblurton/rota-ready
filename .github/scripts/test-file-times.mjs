import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

export const WARN_SECONDS = 10;
export const FAIL_SECONDS = 15;

export const testReportFiles = ['apps/api', 'apps/web', 'packages/shared'].map((dir) => `${dir}/test-report.json`);

export function readTestFileTimes(repoRoot, reportFile) {
  const path = resolve(repoRoot, reportFile);
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, 'utf8')).testResults.map(({ name, startTime, endTime }) => ({
    file: relative(repoRoot, name),
    seconds: (endTime - startTime) / 1000,
  }));
}

export function slowestFirst(times) {
  return [...times].sort((a, b) => b.seconds - a.seconds);
}
