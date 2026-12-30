// Writes the CI report comment: what tests ran on the changed lines, the slowest test files, coverage and changed screens.
// ci.yml's report job runs it on each PR, from the repository root, with the other jobs' results downloaded there.
// node .github/scripts/ci-report.mjs <output file>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { readChangedLines } from './ci-report-changed-lines.mjs';
import { diffCoverageLines } from './ci-report-diff-coverage.mjs';
import { readLineCoverage } from './ci-report-line-coverage.mjs';
import { packages, readPackageSummaries } from './ci-report-vitest-coverage.mjs';
import { coverageLines } from './ci-report-coverage.mjs';
import { keyScreenLines } from './ci-report-key-screens.mjs';
import { slowestApiTestLines, slowestWebTestLines } from './ci-report-slowest.mjs';
import { readJourneyCoverage } from './journey-coverage.mjs';

const [outputFile] = process.argv.slice(2);
const { CHANGED_SCREENS_URL, HEAD_SHA, BASE_SHA, RUN_URL, REPO_URL, PR_NUMBER } = process.env;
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

const summaries = readPackageSummaries(repositoryRoot);
const journey = readJourneyCoverage(repositoryRoot);

const documentationUrl = REPO_URL
  ? `${REPO_URL}/blob/main/docs/developing/ci-report.md`
  : 'docs/developing/ci-report.md';

function footerLine() {
  const commit = HEAD_SHA && `commit ${HEAD_SHA.slice(0, 7)}`;
  const links = [`[How to read it](${documentationUrl})`, RUN_URL && `[CI run](${RUN_URL})`, commit];
  return links.filter(Boolean).join(' · ');
}

const lines = [
  '<!-- ci-report -->',
  '## CI report',
  '',
  ...diffCoverageLines({
    changes: readChangedLines({ repositoryRoot, baseSha: BASE_SHA, headSha: HEAD_SHA }),
    coverage: readLineCoverage({
      repositoryRoot,
      packageDirectories: [...packages.map(({ dir }) => dir), 'apps/web'],
    }),
    repositoryUrl: REPO_URL,
    pullNumber: PR_NUMBER,
    hasWholeJourney: journey?.incomplete.length === 0,
  }),
  '',
  '### Slowest API tests',
  '',
  ...slowestApiTestLines(repositoryRoot),
  '',
  '### Slowest web tests',
  '',
  ...slowestWebTestLines(repositoryRoot),
  '',
  '### Overall coverage',
  '',
  ...coverageLines({ summaries, journey }),
  '',
  ...keyScreenLines({
    summary: readScreensSummary(),
    repositoryUrl: REPO_URL,
    headSha: HEAD_SHA,
    changedScreensUrl: CHANGED_SCREENS_URL,
  }),
  '',
  footerLine(),
  '',
];

writeFileSync(outputFile, lines.join('\n'));
