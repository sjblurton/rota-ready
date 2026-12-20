import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { readJourneyCoverage } from './journey-coverage.mjs';

const [outputFile, commit] = process.argv.slice(2);
const journey = readJourneyCoverage(process.cwd());

if (!journey || journey.incomplete.length > 0) {
  throw new Error("The journey's coverage is missing or incomplete, so there is no summary for main.");
}

const files = Object.fromEntries(
  [...journey.files].map(([file, { lines, branches }]) => [
    file,
    {
      lines: { covered: lines.covered, total: lines.total },
      branches: { covered: branches.covered, total: branches.total },
    },
  ]),
);
writeFileSync(outputFile, JSON.stringify({ commit, files }));
