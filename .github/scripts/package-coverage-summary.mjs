import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { packageFiles, readPackageSummaries } from './ci-report-vitest-coverage.mjs';

const [outputFile, commit] = process.argv.slice(2);

const measured = readPackageSummaries(process.cwd()).filter(({ summary }) => summary);
if (measured.length === 0) {
  throw new Error('No package has coverage, so there is no summary for main.');
}

const packages = Object.fromEntries(
  measured.map(({ dir, summary }) => [
    dir,
    Object.fromEntries(
      [...packageFiles({ summary, dir })].map(([file, { lines, branches }]) => [
        file,
        {
          lines: { covered: lines.covered, total: lines.total },
          branches: { covered: branches.covered, total: branches.total },
        },
      ]),
    ),
  ]),
);
writeFileSync(outputFile, JSON.stringify({ commit, packages }));
