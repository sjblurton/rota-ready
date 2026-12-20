import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import process from 'node:process';

const [screensDirectory, baseRef, headSha, outputFile, changedDirectory] = process.argv.slice(2);
const { OUTCOME, COMMIT } = process.env;
const CI_BOT_EMAIL = '41898282+github-actions[bot]@users.noreply.github.com';

function git(...gitArguments) {
  return execFileSync('git', gitArguments, { encoding: 'utf8' });
}

function changesSince(ref) {
  return git('diff', '--cached', '--name-status', '--no-renames', ref, '--', screensDirectory)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split('\t', 2);
      return { status, path, screen: basename(path, '.png') };
    });
}

git('add', '--', screensDirectory);
const mergeBase = git('merge-base', baseRef, headSha).trim();
const thisRun = changesSince(headSha);
const sinceBase = changesSince(mergeBase);

mkdirSync(changedDirectory, { recursive: true });
for (const { path } of thisRun) {
  if (existsSync(path)) copyFileSync(path, join(changedDirectory, basename(path)));
}

const headIsCiScreensCommit = git('log', '-1', '--format=%ae', headSha).trim() === CI_BOT_EMAIL;
const outcome = OUTCOME === 'unchanged' && headIsCiScreensCommit ? 'confirmed' : OUTCOME || 'unchanged';
const commit = COMMIT || (outcome === 'confirmed' ? headSha : null);

writeFileSync(outputFile, JSON.stringify({ outcome, commit, thisRun, sinceBase }, null, 2));
