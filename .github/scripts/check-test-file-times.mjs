import { existsSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import process from 'node:process';

const BUDGET_SECONDS = 10;

const overBudgetUntilSplit = new Map([
  ['apps/api/src/features/rota/rota.send-updates.test.ts', 'https://github.com/sjblurton/rota-ready/issues/223'],
]);

const reportFiles = ['apps/api', 'apps/web', 'packages/shared'].map((dir) => `${dir}/test-report.json`);
const repoRoot = process.cwd();

function print(line) {
  process.stdout.write(`${line}\n`);
}

function readTestFileTimes(reportFile) {
  const path = resolve(repoRoot, reportFile);
  if (!existsSync(path)) {
    print(`::error file=${reportFile}::${reportFile} is missing, so test file times can't be checked. Run the tests first.`);
    process.exitCode = 1;
    return [];
  }
  return JSON.parse(readFileSync(path, 'utf8')).testResults.map(({ name, startTime, endTime }) => ({
    file: relative(repoRoot, name),
    seconds: (endTime - startTime) / 1000,
  }));
}

const times = reportFiles.flatMap(readTestFileTimes).sort((a, b) => b.seconds - a.seconds);

for (const { file, seconds } of times) {
  const overBudget = seconds > BUDGET_SECONDS;
  const splitTicket = overBudgetUntilSplit.get(file);
  const took = `${file} took ${seconds.toFixed(1)} s`;
  if (overBudget && splitTicket) {
    print(`::warning file=${file}::${took}, over the ${BUDGET_SECONDS} s budget. It is allowed until ${splitTicket} splits it.`);
  } else if (overBudget) {
    print(
      `::error file=${file}::${took}, over the ${BUDGET_SECONDS} s budget. Split it by area, as .claude/skills/scenario-tests/SKILL.md describes.`,
    );
    process.exitCode = 1;
  } else if (splitTicket) {
    print(`::notice file=${file}::${took}, inside the ${BUDGET_SECONDS} s budget. Remove it from the allowlist once ${splitTicket} is closed.`);
  }
}

const reportedFiles = new Set(times.map(({ file }) => file));
for (const [file, splitTicket] of overBudgetUntilSplit) {
  if (!reportedFiles.has(file)) {
    print(`::warning::${file} is on the allowlist but no test report has it. Remove it from the allowlist once ${splitTicket} is closed.`);
  }
}

const slowest = times[0];
if (slowest) {
  print(`Checked ${times.length} test files against the ${BUDGET_SECONDS} s budget. Slowest: ${slowest.file} at ${slowest.seconds.toFixed(1)} s.`);
}
