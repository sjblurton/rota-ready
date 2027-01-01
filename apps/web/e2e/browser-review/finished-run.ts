import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { unreportedIn } from './report.ts';

const REVIEWED_COMMIT_FILE = 'reviewed-commit.txt';

export function unreportedInFolder(outFolder: string) {
  return unreportedIn(readFileSync(path.join(outFolder, 'report.md'), 'utf8'));
}

type RecordFinishedRunArguments = { outFolder: string; commit: string; review: () => Promise<void> };

export async function recordFinishedRun({ outFolder, commit, review }: RecordFinishedRunArguments) {
  await review();
  const unreported = unreportedInFolder(outFolder);
  if (unreported.length === 0) {
    writeFileSync(path.join(outFolder, REVIEWED_COMMIT_FILE), `${commit}\n`);
  }
  return unreported;
}
