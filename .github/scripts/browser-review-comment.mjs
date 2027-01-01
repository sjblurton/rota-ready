// Turns a browser review's report into the comment to post: uploads the pictures the report shows with
// pr-shot.sh, puts their addresses in place of the file names, puts each line of the poster's tickets.md
// under the problem with its number, and writes comment.md beside the report.
// The Owner reads only what is new, so a problem marked Known or Decided against stays out of the comment,
// with its pictures, and the rest are numbered again. report.md keeps them all.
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

const PROBLEM = /^(\d+)\. .*(?=\n\n +<img )/;
const TOP_LEVEL_BLOCKS = /\n\n(?=\S)/;
const TICKET_LINE = /^(\d+)\. (\S.*)$/;
const MARK = /^\*\*([^*]+):\*\* /;
const OTHER_PROBLEM = /\b(problem )(\d+)\b/gi;
// A plural, "point", or a second number joined to the first, such as "problem 2 and 3": each would move only in part.
const UNMOVABLE_REFERENCE = /\b(?:problems|points?) \d|\bproblem \d+(?:,| and| or| to| ?[&/–-])+ ?\d/i;
const MARKS = {
  New: { isShown: true },
  "This PR's": { isShown: true },
  Known: { isShown: false, proof: /#\d+/ },
  'Decided against': { isShown: false, proof: /#\d+|ADR-\d+|https?:\/\/|\.md\b/ },
};

const report = readFileSync(path.join(folder, 'report.md'), 'utf8');
const ticketsFile = path.join(folder, 'tickets.md');
const written = existsSync(ticketsFile) ? readFileSync(ticketsFile, 'utf8').split('\n') : [];
const lines = written.filter((line) => line.trim()).map((line) => TICKET_LINE.exec(line));
const tickets = new Map(lines.map((line) => [line?.[1], line?.[2]]));
const blocks = report.split(TOP_LEVEL_BLOCKS).map((text) => ({ text, number: PROBLEM.exec(text)?.[1] }));
const problems = blocks.map(({ number }) => number).filter(Boolean);
const found = lines.map((line) => line?.[1] ?? '?');
if (found.join(',') !== problems.join(',')) {
  const wanted = problems.join(', ') || 'none';
  const had = found.join(', ') || 'none';
  throw new Error(`tickets.md needs one line for each problem number, in order. Wanted: ${wanted}. Found: ${had}.`);
}

function markOf(number) {
  const line = tickets.get(number);
  const mark = MARKS[MARK.exec(line)?.[1]];
  if (!mark) {
    const allowed = Object.keys(MARKS).join(', ');
    throw new Error(`Line ${number} of tickets.md needs one of these marks, as in "**New:** …": ${allowed}.`);
  }
  if (mark.proof && !mark.proof.test(line)) {
    throw new Error(`Line ${number} of tickets.md must name its open ticket (Known) or where it was decided.`);
  }
  return mark;
}

const MISSED_POINT = /\(Point \d+ of what was asked is missing\.\)/;

const leftOutByNumber = new Map(problems.map((number) => [number, !markOf(number).isShown]));
const missed = blocks.find(
  ({ text, number }) => leftOutByNumber.get(number) && MISSED_POINT.test(text.split('\n', 1)[0]),
);
if (missed) {
  throw new Error(`Problem ${missed.number} is a point of the ticket that is missing, so mark it New or This PR's.`);
}
const shown = problems.filter((number) => !leftOutByNumber.get(number));
const newNumbers = new Map(shown.map((number, index) => [number, String(index + 1)]));

function renumbered(line) {
  if (UNMOVABLE_REFERENCE.test(line)) {
    throw new Error(
      'tickets.md points at another problem as "problem <number>", one number each time, as in "problem 2 and problem 3".',
    );
  }
  return line.replaceAll(OTHER_PROBLEM, (_whole, word, number) => {
    if (!newNumbers.has(number)) {
      throw new Error(`tickets.md points at problem ${number}, which the comment doesn't show. Name its ticket.`);
    }
    return `${word}${newNumbers.get(number)}`;
  });
}

function problemBlock({ text, number }) {
  const marker = `${newNumbers.get(number)}.`;
  const indent = ' '.repeat(marker.length + 1);
  const [sentence, ...rest] = text
    .replaceAll(/^ +(?=\S)/gm, (spaces) => spaces.slice(number.length + 2) + indent)
    .split('\n');
  const titled = sentence.replace(`${number}.`, () => marker);
  return [titled, '', `${indent}${renumbered(tickets.get(number))}`, ...rest].join('\n');
}

const HEADING = /^\*\*(?:Worth fixing|Small things)\*\*$/;
const kept = blocks.filter(({ number }) => !leftOutByNumber.get(number));
const headed = kept.filter(({ text }, index) => !HEADING.test(text) || kept[index + 1]?.number);
const body = headed.map(({ text, number }) => (number ? problemBlock({ text, number }) : text)).join('\n\n');

const PICTURE = /src="([^"/]+)"/g;
const UPLOADED = /^!\[[^\]]*\]\((\S+\/([^/\s]+))\)$/gm;
const ADDED_AFTERWARDS = [
  '*The line under each number was added afterwards, not by the reviewer.',
  'Merging this PR is a yes to each new ticket those lines recommend, unless you say otherwise.*',
].join(' ');

const names = [...new Set([...body.matchAll(PICTURE)].map(([, name]) => name))];
const files = names.map((name) => path.join(folder, name));
const uploaded =
  files.length > 0
    ? execFileSync(path.join(import.meta.dirname, 'pr-shot.sh'), [pullRequest, ...files], { encoding: 'utf8' })
    : '';
const addresses = new Map([...uploaded.matchAll(UPLOADED)].map(([, address, name]) => [name, address]));

const linked = body.replaceAll(PICTURE, (_whole, name) => {
  const address = addresses.get(name);
  if (!address) {
    throw new Error(`No address for ${name}`);
  }
  return `src="${address}"`;
});

const leftOut = problems.length - shown.length;
const known =
  leftOut === 1
    ? '1 known problem was left out: it has a ticket or was decided against.'
    : `${leftOut} known problems were left out: each has a ticket or was decided against.`;
const notices = [...(shown.length > 0 ? [ADDED_AFTERWARDS] : []), ...(leftOut > 0 ? [`*${known}*`] : [])];
const comment = ['> *Written by Claude Code.*', ...notices, linked].join('\n\n');

writeFileSync(path.join(folder, 'comment.md'), `${comment.trimEnd()}\n`);

const reviewedCommitFile = path.join(folder, 'reviewed-commit.txt');
if (existsSync(reviewedCommitFile)) {
  const commit = readFileSync(reviewedCommitFile, 'utf8').trim();
  writeFileSync(path.join(folder, 'finished.txt'), `Browser review of #${pullRequest} at ${commit}: finished\n`);
}
