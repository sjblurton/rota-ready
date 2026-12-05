import process from 'node:process';
import { FAIL_SECONDS, WARN_SECONDS, readTestFileTimes, slowestFirst, testReportFiles } from './test-file-times.mjs';

const SPLIT_ADVICE = 'Split it by area, as .claude/skills/scenario-tests/SKILL.md describes.';
const repoRoot = process.cwd();

function print(line) {
  process.stdout.write(`${line}\n`);
}

function readOrFlagMissing(reportFile) {
  const times = readTestFileTimes(repoRoot, reportFile);
  if (times) return times;
  print(`::error file=${reportFile}::${reportFile} is missing, so test file times can't be checked. Run the tests first.`);
  process.exitCode = 1;
  return [];
}

const times = slowestFirst(testReportFiles.flatMap(readOrFlagMissing));

for (const { file, seconds } of times) {
  const took = `${file} took ${seconds.toFixed(1)} s`;
  if (seconds > FAIL_SECONDS) {
    print(`::error file=${file}::${took}, over the ${FAIL_SECONDS} s limit. ${SPLIT_ADVICE}`);
    process.exitCode = 1;
  } else if (seconds > WARN_SECONDS) {
    print(`::warning file=${file}::${took}, over the ${WARN_SECONDS} s budget, and CI fails at ${FAIL_SECONDS} s. ${SPLIT_ADVICE}`);
  }
}

const slowest = times[0];
if (slowest) {
  print(
    `Checked ${times.length} test files: warn over ${WARN_SECONDS} s, fail over ${FAIL_SECONDS} s. Slowest: ${slowest.file} at ${slowest.seconds.toFixed(1)} s.`,
  );
}
