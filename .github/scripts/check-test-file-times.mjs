// Fails when a test file that a pull request adds or changes is far slower than the rest, and warns about the others.
// CI runs it after the tests (.github/workflows/ci.yml). To run it: `pnpm test:file-times <base>` after a test run,
// which reads that run's reports. Without <base> it only warns.
import process from 'node:process';
import {
  FAIL_MULTIPLE,
  FAIL_SECONDS,
  WARN_MULTIPLE,
  changedFilesSince,
  judgeTestFileTimes,
  readTestFileTimes,
  testReportFiles,
  verdict,
} from './test-file-times.mjs';

const SPLIT_ADVICE = 'Split it by area, as .claude/skills/scenario-tests/SKILL.md describes.';
const repositoryRoot = process.cwd();

function print(line) {
  process.stdout.write(`${line}\n`);
}

function readOrFlagMissing(reportFile) {
  const times = readTestFileTimes(repositoryRoot, reportFile);
  if (times) {
    return times;
  }
  print(
    `::error file=${reportFile}::${reportFile} is missing, so test file times can't be checked. Run the tests first.`,
  );
  process.exitCode = 1;
  return [];
}

function describeTime({ seconds, multiple }) {
  return `${seconds.toFixed(1)} s, ${multiple.toFixed(1)}× the run's median of ${medianSeconds.toFixed(1)} s`;
}

function failReason({ multiple }) {
  if (multiple > FAIL_MULTIPLE) {
    return `over the ${FAIL_MULTIPLE}× limit`;
  }
  return `over the ${FAIL_SECONDS} s limit that holds however slow the runner is`;
}

const changedFiles = changedFilesSince({ repositoryRoot, base: process.argv[2] });
const { medianSeconds, files } = judgeTestFileTimes(testReportFiles.flatMap(readOrFlagMissing), changedFiles);

for (const judged of files) {
  const took = `${judged.file} took ${describeTime(judged)}`;
  if (judged.verdict === verdict.fail) {
    print(`::error file=${judged.file}::${took}, ${failReason(judged)}. ${SPLIT_ADVICE}`);
    process.exitCode = 1;
    continue;
  }
  if (judged.isOverLimit) {
    print(
      `::warning file=${judged.file}::${took}, ${failReason(judged)}. It only warns here: no pull request in this run changes it. ${SPLIT_ADVICE}`,
    );
    continue;
  }
  if (judged.verdict === verdict.warn) {
    print(
      `::warning file=${judged.file}::${took}, over the ${WARN_MULTIPLE}× budget, and CI fails at ${FAIL_MULTIPLE}×. ${SPLIT_ADVICE}`,
    );
  }
}

const slowest = files[0];
if (slowest) {
  print(
    `Checked ${files.length} test files against their median of ${medianSeconds.toFixed(1)} s: warn over ${WARN_MULTIPLE}×, fail over ${FAIL_MULTIPLE}× or ${FAIL_SECONDS} s when a pull request adds or changes the file. Slowest: ${slowest.file} at ${slowest.seconds.toFixed(1)} s, ${slowest.multiple.toFixed(1)}×.`,
  );
}
