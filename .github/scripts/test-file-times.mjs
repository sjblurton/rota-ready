import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

export const WARN_MULTIPLE = 3;
export const FAIL_MULTIPLE = 8;
export const FAIL_SECONDS = 30;

export const verdict = { pass: 'pass', warn: 'warn', fail: 'fail' };

export const testReportFiles = ['apps/api', 'apps/web', 'packages/shared'].map((dir) => `${dir}/test-report.json`);

export function readTestFileTimes(repoRoot, reportFile) {
  const path = resolve(repoRoot, reportFile);
  if (!existsSync(path)) return undefined;
  return JSON.parse(readFileSync(path, 'utf8')).testResults.map(({ name, startTime, endTime }) => ({
    file: relative(repoRoot, name),
    seconds: (endTime - startTime) / 1000,
  }));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function verdictFor({ seconds, multiple }) {
  if (multiple > FAIL_MULTIPLE || seconds > FAIL_SECONDS) return verdict.fail;
  if (multiple > WARN_MULTIPLE) return verdict.warn;
  return verdict.pass;
}

export function judgeTestFileTimes(times) {
  const medianSeconds = times.length > 0 ? median(times.map(({ seconds }) => seconds)) : 0;
  const files = times
    .map(({ file, seconds }) => {
      const multiple = medianSeconds > 0 ? seconds / medianSeconds : 0;
      return { file, seconds, multiple, verdict: verdictFor({ seconds, multiple }) };
    })
    .sort((a, b) => b.seconds - a.seconds);
  return { medianSeconds, files };
}
