import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const WARN_MULTIPLE = 3;
export const FAIL_MULTIPLE = 8;
export const FAIL_SECONDS = 30;

export const verdict = { pass: 'pass', warn: 'warn', fail: 'fail' };

export const testReportFiles = ['apps/api', 'apps/web', 'packages/shared', 'packages/eslint-config'].map(
  (directory) => `${directory}/test-report.json`,
);

const journeyReportFile = 'apps/web/journey-report.json';
const journeyDirectory = 'apps/web/e2e';

export function readTestFileTimes(repositoryRoot, reportFile) {
  const reportPath = path.resolve(repositoryRoot, reportFile);
  if (!existsSync(reportPath)) {
    return;
  }
  return JSON.parse(readFileSync(reportPath, 'utf8')).testResults.map(({ name, startTime, endTime }) => ({
    file: path.relative(repositoryRoot, name),
    seconds: (endTime - startTime) / 1000,
  }));
}

function suiteSeconds(suite) {
  const ownSeconds = (suite.specs ?? [])
    .flatMap(({ tests }) => tests)
    .map(({ results }) => results.at(-1))
    .reduce((total, lastAttempt) => total + (lastAttempt?.duration ?? 0) / 1000, 0);
  return (suite.suites ?? []).reduce((total, child) => total + suiteSeconds(child), ownSeconds);
}

export function readJourneyFileTimes(repositoryRoot) {
  const reportPath = path.resolve(repositoryRoot, journeyReportFile);
  if (!existsSync(reportPath)) {
    return;
  }
  return JSON.parse(readFileSync(reportPath, 'utf8')).suites.map((suite) => ({
    file: `${journeyDirectory}/${suite.file}`,
    seconds: suiteSeconds(suite),
  }));
}

function median(values) {
  const sorted = [...values].toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function isOverWarnMultiple({ multiple }) {
  return multiple > WARN_MULTIPLE;
}

function verdictFor({ seconds, multiple }) {
  if (multiple > FAIL_MULTIPLE || seconds > FAIL_SECONDS) {
    return verdict.fail;
  }
  if (isOverWarnMultiple({ multiple })) {
    return verdict.warn;
  }
  return verdict.pass;
}

export function multiplesOfMedian(times) {
  const medianSeconds = times.length > 0 ? median(times.map(({ seconds }) => seconds)) : 0;
  const files = times
    .map(({ file, seconds }) => ({ file, seconds, multiple: medianSeconds > 0 ? seconds / medianSeconds : 0 }))
    .toSorted((a, b) => b.seconds - a.seconds);
  return { medianSeconds, files };
}

export function changedFilesSince({ repositoryRoot, base }) {
  if (!base) {
    return new Set();
  }
  const names = execFileSync('git', ['diff', '--name-only', '--no-renames', `${base}...HEAD`], {
    cwd: repositoryRoot,
    encoding: 'utf8',
  });
  return new Set(names.split('\n').filter(Boolean));
}

export function changedFilesOrNone({ repositoryRoot, base }) {
  try {
    return changedFilesSince({ repositoryRoot, base });
  } catch {
    return new Set();
  }
}

function failsOnlyWhenChanged({ file, verdict: judged }, changedFiles) {
  if (judged !== verdict.fail || changedFiles.has(file)) {
    return judged;
  }
  return verdict.warn;
}

export function judgeTestFileTimes(times, changedFiles = new Set()) {
  const { medianSeconds, files } = multiplesOfMedian(times);
  return {
    medianSeconds,
    files: files.map((timed) => {
      const limitVerdict = verdictFor(timed);
      return {
        ...timed,
        isOverLimit: limitVerdict === verdict.fail,
        verdict: failsOnlyWhenChanged({ file: timed.file, verdict: limitVerdict }, changedFiles),
      };
    }),
  };
}
