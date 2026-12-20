import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  FAIL_MULTIPLE,
  FAIL_SECONDS,
  WARN_MULTIPLE,
  isOverWarnMultiple,
  judgeTestFileTimes,
  multiplesOfMedian,
  readJourneyFileTimes,
  readTestFileTimes,
  testReportFiles,
  verdict,
} from './test-file-times.mjs';
import { filesWithNoLineRun, readJourneyCoverage, sumMetric } from './journey-coverage.mjs';
import { MOVED_FILES_SHOWN, compareMetric, describeChange, movedFiles } from './journey-coverage-comparison.mjs';
import { describeMainCommit, readMainJourneyCoverage } from './journey-coverage-main.mjs';

const [baseRef, outputFile] = process.argv.slice(2);
const { SCREENSHOTS_URL, CHANGED_SCREENS_URL, HEAD_SHA, BASE_SHA, RUN_URL, REPO_URL } = process.env;
const repositoryRoot = process.cwd();

const packages = [
  { name: 'API', dir: 'apps/api' },
  { name: 'Shared', dir: 'packages/shared' },
  { name: 'ESLint config', dir: 'packages/eslint-config' },
];

function readSummary(directory) {
  const file = path.resolve(repositoryRoot, directory, 'coverage/coverage-summary.json');
  if (!existsSync(file)) {
    return;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return;
  }
}

function formatRatio({ covered, total }) {
  if (total === 0) {
    return 'n/a';
  }
  return `${((covered / total) * 100).toFixed(1)}% (${covered}/${total})`;
}

function changedFiles() {
  try {
    return execFileSync('git', ['diff', '--name-only', '--diff-filter=AMR', `${baseRef}...HEAD`], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
  } catch {
    return;
  }
}

const summaries = packages.map((measuredPackage) => ({
  ...measuredPackage,
  summary: readSummary(measuredPackage.dir),
}));
const fileCoverage = new Map();
for (const { summary = {} } of summaries) {
  const measuredFiles = Object.entries(summary);
  for (const [file, metrics] of measuredFiles) {
    if (file !== 'total') {
      fileCoverage.set(path.relative(repositoryRoot, file), metrics);
    }
  }
}

function slowFileTable(fileHeading, slow) {
  return [
    `| ${fileHeading} | Time | Multiple of the median |`,
    '|---|---|---|',
    ...slow.map(
      ({ file, seconds, multiple, failsCi }) =>
        `| \`${file}\` | ${seconds.toFixed(1)} s | ${multiple.toFixed(1)}×${failsCi ? ' (fails CI)' : ''} |`,
    ),
  ];
}

function slowTestFileLines() {
  const reports = testReportFiles.map((reportFile) => readTestFileTimes(repositoryRoot, reportFile));
  if (reports.every((times) => !times)) {
    return ["The tests didn't report their times on this run, so slow files can't be listed."];
  }
  const { medianSeconds, files } = judgeTestFileTimes(reports.flatMap((times = []) => times));
  const slow = files.filter((judged) => judged.verdict !== verdict.pass);
  const median = `${medianSeconds.toFixed(1)} s`;
  if (slow.length === 0) {
    return [`No test file took over ${WARN_MULTIPLE}× the median file time (${median}).`];
  }
  return [
    `Over ${WARN_MULTIPLE}× the median file time (${median}). Split each one by area (\`.claude/skills/scenario-tests/SKILL.md\`) before it reaches ${FAIL_MULTIPLE}× or ${FAIL_SECONDS} s, where CI fails.`,
    '',
    ...slowFileTable(
      'File',
      slow.map((judged) => ({ ...judged, failsCi: judged.verdict === verdict.fail })),
    ),
  ];
}

function slowJourneyFileLines() {
  const times = readJourneyFileTimes(repositoryRoot);
  if (!times?.length) {
    return ["The journey didn't report its times on this run, so slow journey files can't be listed."];
  }
  const { medianSeconds, files } = multiplesOfMedian(times);
  const slow = files.filter(isOverWarnMultiple);
  const median = `${medianSeconds.toFixed(1)} s`;
  if (slow.length === 0) {
    return [`No journey file took over ${WARN_MULTIPLE}× the median journey file time (${median}).`];
  }
  return [
    `Over ${WARN_MULTIPLE}× the median journey file time (${median}). This only warns. Split each one by area, or move rule variants into API tests (\`.claude/skills/scenario-tests/SKILL.md\`, **Playwright, where it fits**).`,
    '',
    ...slowFileTable('Journey file', slow),
  ];
}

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

const screenChangeNames = { A: 'added', M: 'changed', D: 'removed' };
const screensCommittedOutcomes = new Set(['pushed', 'confirmed', 'unchanged']);

function changedScreensArtifact() {
  return CHANGED_SCREENS_URL
    ? `the [changed-screens](${CHANGED_SCREENS_URL}) artifact`
    : 'the changed-screens artifact';
}

function screensOutcomeLine({ outcome, commit, thisRun }) {
  const count = `${thisRun.length} ${thisRun.length === 1 ? 'screen' : 'screens'}`;
  const commitLink = commit && REPO_URL ? `[${commit.slice(0, 7)}](${REPO_URL}/commit/${commit})` : commit?.slice(0, 7);
  switch (outcome) {
    case 'pushed': {
      return `CI committed ${count} that changed in ${commitLink}, so **Files changed** shows each one before and after. That commit's own run checks them again.`;
    }
    case 'confirmed': {
      return `This commit, ${commitLink}, is CI's screens commit, and this run took the same screens again.`;
    }
    case 'no-token': {
      return `${count} changed, but CI didn't commit them, because the \`SCREENS_PUSH_TOKEN\` secret isn't set (\`bash .github/scripts/screens-token-wizard.sh\` sets it up). They're in ${changedScreensArtifact()}.`;
    }
    case 'main': {
      return `${count} changed. CI never commits to \`main\`, so they're in ${changedScreensArtifact()}.`;
    }
    case 'fork': {
      return `${count} changed. CI never pushes to a fork's branch, so they're in ${changedScreensArtifact()}.`;
    }
    case 'repeat': {
      return `${count} changed again on CI's own screens commit, so a screen isn't the same from run to run. CI didn't push them, to avoid a loop, and the Key screens job fails until that screen is the same every run. They're in ${changedScreensArtifact()}.`;
    }
    case 'push-failed': {
      return `${count} changed, but CI couldn't push them: either the branch moved on, and the newer commit's run takes them again, or \`SCREENS_PUSH_TOKEN\` has expired, so the Key screens job fails. They're in ${changedScreensArtifact()}.`;
    }
    default: {
      return 'No key screen changed on this run.';
    }
  }
}

function keyScreenLines() {
  const summary = readScreensSummary();
  if (!summary) {
    return ["The key screens didn't run on this run, so there's nothing to list."];
  }
  const ref = screensCommittedOutcomes.has(summary.outcome) ? (summary.commit ?? HEAD_SHA) : undefined;
  const screenLink = ({ path, screen, status }) =>
    status !== 'D' && REPO_URL && ref ? `[${screen}](${REPO_URL}/blob/${ref}/${path})` : screen;
  return [
    screensOutcomeLine(summary),
    '',
    ...(summary.sinceBase.length === 0
      ? ['This PR changes no key screen.']
      : [
          'Screens this PR changes:',
          '',
          '| Screen | Change |',
          '|---|---|',
          ...summary.sinceBase.map(
            (change) => `| ${screenLink(change)} | ${screenChangeNames[change.status] ?? change.status} |`,
          ),
        ]),
  ];
}

const lines = [
  '<!-- ci-report -->',
  '## CI report',
  '',
  SCREENSHOTS_URL
    ? `**Journey screenshots:** [journey-screenshots](${SCREENSHOTS_URL})`
    : '**Journey screenshots:** none were uploaded on this run.',
  '',
  '### Key screens',
  '',
  ...keyScreenLines(),
  '',
  '### Slow test files',
  '',
  ...slowTestFileLines(),
  '',
  '### Slow journey files',
  '',
  ...slowJourneyFileLines(),
  '',
  '### Coverage',
  '',
];

const journey = readJourneyCoverage(repositoryRoot);
const isJourneyWhole = journey?.incomplete.length === 0;
const never = isJourneyWhole ? filesWithNoLineRun(journey.files) : [];
const journeyFiles = isJourneyWhole ? journey.files : [];
for (const [file, metrics] of journeyFiles) {
  fileCoverage.set(file, metrics);
}

const main = isJourneyWhole ? readMainJourneyCoverage(repositoryRoot) : undefined;
const mainFiles = main?.files ?? new Map();
const mainTotals = {
  lines: sumMetric([...mainFiles.values()], 'lines'),
  branches: sumMetric([...mainFiles.values()], 'branches'),
};

function journeyCell(metric) {
  if (!main) {
    return formatRatio(journey[metric]);
  }
  const change = compareMetric({ now: journey[metric], before: mainTotals[metric], metric, scope: 'total' });
  return `${formatRatio(journey[metric])}, ${describeChange(change)}`;
}

function journeyRow() {
  if (!journey) {
    return '| Web (journey) | no journey coverage on this run | no journey coverage on this run |';
  }
  if (journey.incomplete.length > 0) {
    return '| Web (journey) | incomplete, not a total | incomplete, not a total |';
  }
  return `| Web (journey) | ${journeyCell('lines')} | ${journeyCell('branches')} |`;
}

function movedFileRow({ file, now, reason, isRemoved }) {
  if (isRemoved) {
    return `| \`${file}\` | removed | removed | ${reason} |`;
  }
  return `| \`${file}\` | ${formatRatio(now.lines)} | ${formatRatio(now.branches)} | ${reason} |`;
}

function hasDrop() {
  return ['lines', 'branches'].some(
    (metric) => compareMetric({ now: journey[metric], before: mainTotals[metric], metric, scope: 'total' }).isDrop,
  );
}

function movedFilesLines() {
  const moved = movedFiles({ files: journey.files, mainFiles });
  if (moved.length === 0 && hasDrop()) {
    return [
      'Web coverage dropped from `main`, spread over files that each moved by no more than the noise between two runs of the same code.',
    ];
  }
  if (moved.length === 0) {
    return ["No web file's coverage moved from `main` by more than the noise between two runs of the same code."];
  }
  const intro = hasDrop()
    ? 'Web coverage dropped from `main`. The files behind it come first:'
    : 'Web files whose coverage moved from `main`:';
  const shown = moved.slice(0, MOVED_FILES_SHOWN);
  const left = moved.length - shown.length;
  return [
    intro,
    '',
    '| File | Lines | Branches | What moved |',
    '|---|---|---|---|',
    ...shown.map(movedFileRow),
    ...(left > 0 ? ['', `and ${left} more.`] : []),
  ];
}

function comparisonLines() {
  if (!isJourneyWhole) {
    return [];
  }
  if (!main) {
    return [
      'Nothing to compare the web row with: no journey coverage from `main` was found, because `main` has not saved one yet or the last one has expired.',
    ];
  }
  return [describeMainCommit({ commit: main.commit, baseSha: BASE_SHA }), '', ...movedFilesLines()];
}

function vitestRow({ name, summary }) {
  if (!summary) {
    return `| ${name} | didn't run | didn't run |`;
  }
  return `| ${name} | ${formatRatio(summary.total.lines)} | ${formatRatio(summary.total.branches)} |`;
}

function incompleteLines() {
  const reasons = [...new Set(journey.incomplete)].toSorted();
  return [
    `Journey coverage is incomplete: ${journey.incomplete.length} coverage ${journey.incomplete.length === 1 ? 'call' : 'calls'} failed, timed out or found no source map, so the figures are left out. A slow runner can cause this. Run the CI again; the journey itself passed.`,
    '',
    ...reasons.slice(0, 10).map((reason) => `- ${reason}`),
  ];
}

function neverLoadedLines() {
  if (!journey) {
    return [];
  }
  if (journey.incomplete.length > 0) {
    return incompleteLines();
  }
  if (never.length === 0) {
    return ["The journey's coverage saw a line run in every web source file."];
  }
  return [
    `<details><summary>${never.length} web source files with no line run in the journey's coverage</summary>`,
    '',
    "The journey's coverage doesn't see tabs a page opens itself, Firefox, or navigations the app starts itself, so a file can be listed here although a step ran it. Each is counted in the Web (journey) row at 0%. Check the journey's own tests before writing a unit test for one.",
    '',
    ...never.map((file) => `- \`${file}\``),
    '',
    '</details>',
  ];
}

lines.push(
  '| Package | Lines | Branches |',
  '|---|---|---|',
  vitestRow(summaries[0]),
  journeyRow(),
  ...summaries.slice(1).map(vitestRow),
  '',
  ...comparisonLines(),
  ...(isJourneyWhole ? [''] : []),
  "The API and the packages are measured by their Vitest runs, which count every source file, including ones no test loads. The web app is measured by the Playwright journey (Chromium's V8 coverage, mapped back to `apps/web/src` through source maps), and counts every web source file in the production build: one the journey never loaded counts at 0%. A web file that no built chunk includes isn't counted, and a changed one is marked `not in the production build`. A file the journey never loaded is measured on the same production build, with nothing run, so its total doesn't depend on whether the journey loaded it. Web components and pages aren't measured by Vitest.",
  '',
  ...neverLoadedLines(),
  '',
  '### Files this PR changed',
  '',
);

const changed = changedFiles();
const sourceFile = /^(apps\/(api|web)|packages\/[^/]+)\/src\/.+\.tsx?$/;
const notCounted = /(^|\/)(shadcn\/|routeTree\.gen\.ts$|generated\/|[^/]+\.d\.ts$|[^/]+\.test\.tsx?$)/;

function coverageIsMissingFor(file) {
  if (file.startsWith('apps/web/')) {
    return !journey || journey.incomplete.length > 0;
  }
  const owner = packages.findIndex(({ dir }) => file.startsWith(`${dir}/`));
  return owner === -1 || !summaries[owner].summary;
}

const runtimeExport =
  /^export\s+(?:async\s+)?(?:const|let|var|function|class|enum|default)\b|^export\s+\*|^export\s+\{(?!\s*type\b)/m;

function holdsRuntimeCode(file) {
  return (
    existsSync(path.resolve(repositoryRoot, file)) &&
    runtimeExport.test(readFileSync(path.resolve(repositoryRoot, file), 'utf8'))
  );
}

function changedFileRow(file) {
  const metrics = fileCoverage.get(file);
  if (metrics) {
    return `| \`${file}\` | ${formatRatio(metrics.lines)} | ${formatRatio(metrics.branches)} |`;
  }
  if (coverageIsMissingFor(file)) {
    return `| \`${file}\` | coverage unavailable on this run | coverage unavailable on this run |`;
  }
  if (file.startsWith('apps/web/') && holdsRuntimeCode(file)) {
    return `| \`${file}\` | not in the production build | not in the production build |`;
  }
  return;
}

if (changed) {
  const rows = changed
    .filter((file) => sourceFile.test(file) && !notCounted.test(file))
    .map(changedFileRow)
    .filter(Boolean);
  if (rows.length === 0) {
    lines.push('No source files with coverage changed.');
  } else {
    lines.push('| File | Lines | Branches |', '|---|---|---|', ...rows);
  }
} else {
  lines.push(`Couldn't diff against \`${baseRef}\`.`);
}

const footer = [HEAD_SHA && `commit ${HEAD_SHA.slice(0, 7)}`, RUN_URL && `[run](${RUN_URL})`]
  .filter(Boolean)
  .join(', ');
lines.push(
  '',
  `<sub>Coverage is for information only. A test file over ${FAIL_MULTIPLE}× the median file time, or over ${FAIL_SECONDS} s, fails the build.${footer ? ` From ${footer}.` : ''}</sub>`,
  '',
);

writeFileSync(outputFile, lines.join('\n'));
