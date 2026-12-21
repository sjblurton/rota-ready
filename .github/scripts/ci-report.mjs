import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { coverageByFile, readPackageSummaries } from './ci-report-vitest-coverage.mjs';
import { coverageLines } from './ci-report-coverage.mjs';
import { keyScreenLines } from './ci-report-key-screens.mjs';
import { lessCoverageLines } from './ci-report-less-coverage.mjs';
import { uncheckedLines } from './ci-report-unchecked.mjs';
import { addedFiles, addedFilesWithoutTests, addedTestFiles } from './ci-report-new-files.mjs';
import { slowestApiTestLines, slowestWebTestLines } from './ci-report-slowest.mjs';
import { readJourneyCoverage } from './journey-coverage.mjs';
import { readMainJourneyCoverage } from './journey-coverage-main.mjs';

const [baseRef, outputFile] = process.argv.slice(2);
const { SCREENSHOTS_URL, CHANGED_SCREENS_URL, HEAD_SHA, BASE_SHA, RUN_URL, REPO_URL } = process.env;
const repositoryRoot = process.cwd();

function readScreensSummary() {
  const file = path.resolve(repositoryRoot, 'screens-summary.json');
  if (!existsSync(file)) {
    return;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return;
  }
}

function bulletList(files) {
  return files.map((file) => `- \`${file}\``);
}

function section({ heading, intro, items }) {
  if (items.length === 0) {
    return [];
  }
  return [heading, '', ...(intro ? [intro, ''] : []), ...bulletList(items), ''];
}

function linkLine() {
  const commit = HEAD_SHA && `commit ${HEAD_SHA.slice(0, 7)}`;
  const links = [
    RUN_URL && `[CI run](${RUN_URL})`,
    SCREENSHOTS_URL && `[journey screenshots](${SCREENSHOTS_URL})`,
    commit,
  ];
  return links.filter(Boolean).join(' · ');
}

function newFileLines({ summaries, journey, fileCoverage }) {
  const added = addedFiles({ baseRef });
  if (!added) {
    return [`Couldn't diff against \`${baseRef}\`.`, ''];
  }
  const withoutTests = addedFilesWithoutTests({
    added,
    repositoryRoot,
    fileCoverage,
    isWebMeasured: journey?.incomplete.length === 0,
  });
  const unchecked = uncheckedLines({ added, summaries, journey });
  return [
    ...section({ heading: '### New test files', items: addedTestFiles({ added }) }),
    ...section({
      heading: '### New files with no tests',
      intro: 'Source files this PR adds that no test ran. For a web file, the journey ran no line of it.',
      items: withoutTests,
    }),
    ...unchecked.flatMap((line) => [line, '']),
  ];
}

const summaries = readPackageSummaries(repositoryRoot);
const journey = readJourneyCoverage(repositoryRoot);
const isJourneyWhole = journey?.incomplete.length === 0;
const main = isJourneyWhole ? readMainJourneyCoverage(repositoryRoot) : undefined;
const fileCoverage = coverageByFile({ repositoryRoot, summaries });
const journeyFiles = isJourneyWhole ? journey.files : [];
for (const [file, metrics] of journeyFiles) {
  fileCoverage.set(file, metrics);
}

const documentationUrl = REPO_URL
  ? `${REPO_URL}/blob/main/docs/testing-and-ci.md#the-ci-report`
  : 'docs/testing-and-ci.md';
const lines = [
  '<!-- ci-report -->',
  '## CI report',
  '',
  `The slowest test files, coverage against \`main\`, and the files this PR adds. [How to read it](${documentationUrl}).`,
  '',
  '### Slowest API tests',
  '',
  ...slowestApiTestLines(repositoryRoot),
  '',
  '### Slowest web tests',
  '',
  ...slowestWebTestLines(repositoryRoot),
  '',
  '### Coverage',
  '',
  ...coverageLines({ summaries, journey, main, baseSha: BASE_SHA }),
  '',
  ...lessCoverageLines({ journey, main }),
  ...newFileLines({ summaries, journey, fileCoverage }),
  ...keyScreenLines({
    summary: readScreensSummary(),
    repositoryUrl: REPO_URL,
    headSha: HEAD_SHA,
    changedScreensUrl: CHANGED_SCREENS_URL,
  }),
  '',
  linkLine(),
  '',
];

writeFileSync(outputFile, lines.join('\n'));
