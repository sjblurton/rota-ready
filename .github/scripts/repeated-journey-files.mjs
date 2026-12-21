import { appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { changedFilesSince } from './test-file-times.mjs';

export const REPEATS = 10;
export const REPEATS_FOR_MANY_FILES = 3;
export const MANY_FILES = 5;

const journeyFilePattern = /^apps\/web\/e2e\/.+\.e2e\.ts$/;

export function repeatsFor(fileCount) {
  return fileCount >= MANY_FILES ? REPEATS_FOR_MANY_FILES : REPEATS;
}

export function journeyFilesChangedSince({ repositoryRoot, base }) {
  return [...changedFilesSince({ repositoryRoot, base })]
    .filter((file) => journeyFilePattern.test(file))
    .filter((file) => existsSync(path.join(repositoryRoot, file)))
    .toSorted();
}

function writeOutputs({ files, repeats }) {
  const lines = [`files=${files.map((file) => path.relative('apps/web', file)).join(' ')}`, `repeats=${repeats}`];
  const outputFile = process.env.GITHUB_OUTPUT;
  if (outputFile) {
    appendFileSync(outputFile, `${lines.join('\n')}\n`);
    return;
  }
  process.stdout.write(`${lines.join('\n')}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = journeyFilesChangedSince({ repositoryRoot: process.cwd(), base: process.argv[2] });
  writeOutputs({ files, repeats: repeatsFor(files.length) });
}
