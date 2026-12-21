import { shortNames } from './ci-report-file-names.mjs';
import {
  judgeTestFileTimes,
  multiplesOfMedian,
  changedFilesSince,
  readJourneyFileTimes,
  readTestFileTimes,
  testReportFiles,
  verdict,
} from './test-file-times.mjs';

export const SLOWEST_SHOWN = 3;

export function slowestToShow({ files }) {
  const slowest = files.slice(0, SLOWEST_SHOWN);
  const failing = files.slice(SLOWEST_SHOWN).filter(({ doesFailCi }) => doesFailCi);
  return [...slowest, ...failing];
}

export function apiTestFilesToShow({ files }) {
  const own = files.filter(({ file }) => file.startsWith('apps/api/'));
  const failingElsewhere = files.filter(({ file, doesFailCi }) => doesFailCi && !file.startsWith('apps/api/'));
  return [...slowestToShow({ files: own }), ...failingElsewhere].toSorted(
    (first, second) => second.seconds - first.seconds,
  );
}

function table({ heading, shown }) {
  const names = shortNames(shown.map(({ file }) => file));
  return [
    `| ${heading} | Time |`,
    '|---|---|',
    ...shown.map(
      ({ file, seconds, doesFailCi }) =>
        `| \`${names.get(file)}\` | ${seconds.toFixed(1)} s${doesFailCi ? ' (fails CI)' : ''} |`,
    ),
  ];
}

export function slowestApiTestLines(repositoryRoot, baseSha) {
  const reports = testReportFiles.map((reportFile) => readTestFileTimes(repositoryRoot, reportFile));
  if (reports.every((times) => !times)) {
    return ["The tests didn't report their times on this run."];
  }
  const { files } = judgeTestFileTimes(
    reports.flatMap((times = []) => times),
    changedFilesSince({ repositoryRoot, base: baseSha }),
  );
  const judged = files.map((file) => ({ ...file, doesFailCi: file.verdict === verdict.fail }));
  return table({ heading: 'Test file', shown: apiTestFilesToShow({ files: judged }) });
}

export function slowestWebTestLines(repositoryRoot) {
  const times = readJourneyFileTimes(repositoryRoot);
  if (!times?.length) {
    return ["The journey didn't report its times on this run."];
  }
  const { files } = multiplesOfMedian(times);
  return table({ heading: 'Journey file', shown: slowestToShow({ files }) });
}
