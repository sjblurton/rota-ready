import {
  judgeTestFileTimes,
  multiplesOfMedian,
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

function table({ heading, files }) {
  return [
    `| ${heading} | Time |`,
    '|---|---|',
    ...slowestToShow({ files }).map(
      ({ file, seconds, doesFailCi }) => `| \`${file}\` | ${seconds.toFixed(1)} s${doesFailCi ? ' (fails CI)' : ''} |`,
    ),
  ];
}

export function slowestApiTestLines(repositoryRoot) {
  const reports = testReportFiles.map((reportFile) => readTestFileTimes(repositoryRoot, reportFile));
  if (reports.every((times) => !times)) {
    return ["The tests didn't report their times on this run."];
  }
  const { files } = judgeTestFileTimes(reports.flatMap((times = []) => times));
  return table({
    heading: 'Test file',
    files: files.map((judged) => ({ ...judged, doesFailCi: judged.verdict === verdict.fail })),
  });
}

export function slowestWebTestLines(repositoryRoot) {
  const times = readJourneyFileTimes(repositoryRoot);
  if (!times?.length) {
    return ["The journey didn't report its times on this run."];
  }
  const { files } = multiplesOfMedian(times);
  return table({ heading: 'Journey file', files });
}
