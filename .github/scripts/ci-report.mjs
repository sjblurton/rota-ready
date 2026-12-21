import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { readPackageSummaries } from './ci-report-vitest-coverage.mjs';
import { coverageLines, dropWarningLines } from './ci-report-coverage.mjs';
import { keyScreenLines } from './ci-report-key-screens.mjs';
import { measuresOf } from './ci-report-measures.mjs';
import { lessCoverageLines } from './ci-report-less-coverage.mjs';
import { slowestApiTestLines, slowestWebTestLines } from './ci-report-slowest.mjs';
import { readJourneyCoverage } from './journey-coverage.mjs';
import { readMainJourneyCoverage } from './journey-coverage-main.mjs';
import { readMainPackageCoverage } from './package-coverage-main.mjs';

const [outputFile] = process.argv.slice(2);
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

function linkLine() {
  const commit = HEAD_SHA && `commit ${HEAD_SHA.slice(0, 7)}`;
  const links = [
    RUN_URL && `[CI run](${RUN_URL})`,
    SCREENSHOTS_URL && `[journey screenshots](${SCREENSHOTS_URL})`,
    commit,
  ];
  return links.filter(Boolean).join(' · ');
}

const summaries = readPackageSummaries(repositoryRoot);
const journey = readJourneyCoverage(repositoryRoot);
const isJourneyWhole = journey?.incomplete.length === 0;
const main = isJourneyWhole ? readMainJourneyCoverage(repositoryRoot) : undefined;
const mainPackages = readMainPackageCoverage(repositoryRoot);
const measures = measuresOf({ summaries, journey, main, mainPackages });

const documentationUrl = REPO_URL
  ? `${REPO_URL}/blob/main/docs/testing-and-ci.md#the-ci-report`
  : 'docs/testing-and-ci.md';
const lines = [
  '<!-- ci-report -->',
  '## CI report',
  '',
  ...dropWarningLines({ measures }),
  `The slowest test files and coverage against \`main\`. [How to read it](${documentationUrl}).`,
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
  ...coverageLines({ measures, journey, main, mainPackages, baseSha: BASE_SHA }),
  '',
  ...lessCoverageLines({ measures }),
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
