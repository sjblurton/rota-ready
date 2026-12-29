// Lists the screen pictures this CI run changed and the ones the whole PR changes, for the CI report.
// It also copies this run's new pictures into a folder, which CI offers as a download.
// ci.yml's Key screens job runs it after push-screens.sh and passes that step's result in OUTCOME and COMMIT:
// node screens-summary.mjs <screens folder> <base branch> <head commit> <output file> <new pictures folder>
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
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
      const [status, screenFile] = line.split('\t', 2);
      return { status, path: screenFile, screen: path.basename(screenFile, '.png') };
    });
}

git('add', '--', screensDirectory);
const mergeBase = git('merge-base', baseRef, headSha).trim();
const thisRun = changesSince(headSha);
const sinceBase = changesSince(mergeBase);

mkdirSync(changedDirectory, { recursive: true });
for (const { path: screenFile } of thisRun) {
  if (!existsSync(screenFile)) {
    continue;
  }
  const copy = path.join(changedDirectory, path.relative(screensDirectory, screenFile));
  mkdirSync(path.dirname(copy), { recursive: true });
  copyFileSync(screenFile, copy);
}

const isHeadCiScreensCommit = git('log', '-1', '--format=%ae', headSha).trim() === CI_BOT_EMAIL;
const outcome = OUTCOME === 'unchanged' && isHeadCiScreensCommit ? 'confirmed' : OUTCOME || 'unchanged';
const commit = COMMIT || (outcome === 'confirmed' ? headSha : null);

writeFileSync(outputFile, JSON.stringify({ outcome, commit, thisRun, sinceBase }, null, 2));
