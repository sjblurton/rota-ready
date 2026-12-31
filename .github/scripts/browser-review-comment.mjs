// Turns a browser review's report into the comment to post: uploads the pictures the report shows with
// pr-shot.sh, puts their addresses in place of the file names, puts each line of the poster's tickets.md
// under the problem with its number, and writes comment.md beside the report.
// A run that completed left the commit it saw, and then finished.txt holds the line the `gh pr ready` hook reads.
// Run by hand after `pnpm browser-review`: pnpm browser-review:comment <pr> <out folder>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const [pullRequest, folder] = process.argv.slice(2);
if (!pullRequest || !folder) {
  throw new Error('Usage: pnpm browser-review:comment <pr> <out folder>');
}

const PROBLEM = /^(\d+)\. .*(?=\n\n +<img )/gm;
const TICKET_LINE = /^(\d+)\. (\S.*)$/;

const report = readFileSync(path.join(folder, 'report.md'), 'utf8');
const ticketsFile = path.join(folder, 'tickets.md');
const written = existsSync(ticketsFile) ? readFileSync(ticketsFile, 'utf8').split('\n') : [];
const lines = written.filter((line) => line.trim()).map((line) => TICKET_LINE.exec(line));
const tickets = new Map(lines.map((line) => [line?.[1], line?.[2]]));
const problems = [...report.matchAll(PROBLEM)].map(([, number]) => number);
const found = lines.map((line) => line?.[1] ?? '?');
if (found.join(',') !== problems.join(',')) {
  const wanted = problems.join(', ') || 'none';
  const had = found.join(', ') || 'none';
  throw new Error(`tickets.md needs one line for each problem number, in order. Wanted: ${wanted}. Found: ${had}.`);
}

const PICTURE = /src="([^"/]+)"/g;
const UPLOADED = /^!\[[^\]]*\]\((\S+\/([^/\s]+))\)$/gm;
const ADDED_AFTERWARDS = [
  '*The line under each number was added afterwards, not by the reviewer.',
  'Merging this PR is a yes to each new ticket those lines recommend, unless you say otherwise.*',
].join(' ');

const names = [...new Set([...report.matchAll(PICTURE)].map(([, name]) => name))];
const files = names.map((name) => path.join(folder, name));
const uploaded =
  files.length > 0
    ? execFileSync(path.join(import.meta.dirname, 'pr-shot.sh'), [pullRequest, ...files], { encoding: 'utf8' })
    : '';
const addresses = new Map([...uploaded.matchAll(UPLOADED)].map(([, address, name]) => [name, address]));

const linked = report.replaceAll(PICTURE, (_whole, name) => {
  const address = addresses.get(name);
  if (!address) {
    throw new Error(`No address for ${name}`);
  }
  return `src="${address}"`;
});

const ticketed = linked.replaceAll(PROBLEM, (item, number) => {
  const indent = ' '.repeat(number.length + 2);
  return `${item}\n\n${indent}${tickets.get(number)}`;
});
const notice = problems.length > 0 ? `${ADDED_AFTERWARDS}\n\n` : '';

writeFileSync(path.join(folder, 'comment.md'), `> *Written by Claude Code.*\n\n${notice}${ticketed}`);

const reviewedCommitFile = path.join(folder, 'reviewed-commit.txt');
if (existsSync(reviewedCommitFile)) {
  const commit = readFileSync(reviewedCommitFile, 'utf8').trim();
  writeFileSync(path.join(folder, 'finished.txt'), `Browser review of #${pullRequest} at ${commit}: finished\n`);
}
