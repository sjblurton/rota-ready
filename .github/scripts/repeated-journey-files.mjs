import { appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { changedFilesSince } from './test-file-times.mjs';

export const MOST_REPEATS = 10;
export const FEWEST_REPEATS = 2;
export const FILE_RUN_BUDGET = 40;
export const FILES_RUN_ON_THEIR_OWN = ['apps/web/e2e/operator.e2e.ts'];

const journeyFilePattern = /^apps\/web\/e2e\/[\w./-]+\.e2e\.ts$/;

export function repeatsFor(fileCount) {
  if (fileCount === 0) {
    return 0;
  }
  const repeats = Math.min(MOST_REPEATS, Math.floor(FILE_RUN_BUDGET / fileCount));
  return repeats < FEWEST_REPEATS ? 0 : repeats;
}

export function journeyFilesChangedSince({ repositoryRoot, base }) {
  return [...changedFilesSince({ repositoryRoot, base })]
    .filter((file) => journeyFilePattern.test(file) && !file.includes('..'))
    .filter((file) => existsSync(path.join(repositoryRoot, file)))
    .toSorted();
}

function toWebPath(file) {
  return path.relative('apps/web', file);
}

export function planRepeats(changedFiles) {
  const repeats = repeatsFor(changedFiles.length);
  const onTheirOwn = changedFiles.filter((file) => FILES_RUN_ON_THEIR_OWN.includes(file));
  const together = changedFiles.filter((file) => !FILES_RUN_ON_THEIR_OWN.includes(file));
  return {
    repeats,
    files: repeats > 0 ? together.map(toWebPath) : [],
    filesOnTheirOwn: repeats > 0 ? onTheirOwn.map(toWebPath) : [],
    warning:
      repeats === 0 && changedFiles.length > 0
        ? `${changedFiles.length} journey files changed, too many to repeat each ${FEWEST_REPEATS} times within ${FILE_RUN_BUDGET} file runs, so none are repeated. Run them with --repeat-each yourself.`
        : '',
  };
}

function writeOutputs({ repeats, files, filesOnTheirOwn, warning }) {
  const lines = [`files=${files.join(' ')}`, `files_on_their_own=${filesOnTheirOwn.join(' ')}`, `repeats=${repeats}`];
  const outputFile = process.env.GITHUB_OUTPUT;
  if (warning) {
    process.stdout.write(`::warning::${warning}\n`);
  }
  if (outputFile) {
    appendFileSync(outputFile, `${lines.join('\n')}\n`);
    return;
  }
  process.stdout.write(`${lines.join('\n')}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const changedFiles = journeyFilesChangedSince({ repositoryRoot: process.cwd(), base: process.argv[2] });
  writeOutputs(planRepeats(changedFiles));
}
