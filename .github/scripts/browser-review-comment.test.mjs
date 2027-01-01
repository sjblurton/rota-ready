import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'browser-review-comment.mjs');

let root;

function makeComment(files) {
  root = mkdtempSync(path.join(tmpdir(), 'review-comment-'));
  const remote = path.join(root, 'owner', 'repo.git');
  const clone = path.join(root, 'clone');
  execFileSync('git', ['init', '-q', '--bare', remote]);
  execFileSync('git', ['clone', '-q', remote, clone], { stdio: 'ignore' });
  mkdirSync(path.join(root, 'out'));
  writeFileSync(path.join(root, 'out', 'screen-1.png'), 'picture');
  for (const [name, contents] of Object.entries(files)) {
    writeFileSync(path.join(root, 'out', name), contents);
  }
  const identity = { GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.com' };
  const committer = { GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.com' };
  return spawnSync('node', [script, '12', path.join(root, 'out')], {
    cwd: clone,
    encoding: 'utf8',
    env: { ...process.env, ...identity, ...committer },
  });
}

const comment = () => readFileSync(path.join(root, 'out', 'comment.md'), 'utf8');

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('when a report with a picture is made into a comment', () => {
  beforeEach(() => {
    makeComment({ 'report.md': '<img src="screen-1.png" width="240">\n' });
  });

  it('says who wrote it', () => {
    expect(comment()).toMatch(/^> \*Written by Claude Code\.\*\n\n/);
  });

  it('links the uploaded picture', () => {
    expect(comment()).toMatch(
      /<img src="https:\/\/raw\.githubusercontent\.com\/owner\/repo\/[0-9a-f]{40}\/12\/screen-1\.png" width="240">\n$/,
    );
  });
});

const picture = '   <img src="screen-1.png">';
const twoProblems = `1. No Archive button.\n\n${picture}\n\n   1. Press Staff.\n\n2. Names are cut off.\n\n${picture}\n`;

describe('when a line starts with a number but no picture is under it', () => {
  beforeEach(() => {
    makeComment({ 'report.md': '- Step: Open Staff.\n2. Click Add.\n' });
  });

  it('is not taken for a problem', () => {
    expect(comment()).toContain('2. Click Add.');
  });
});

describe('when every problem number has a ticket line', () => {
  beforeEach(() => {
    const tickets = "1. **New:** I recommend one.\n2. **This PR's:** small.\n";
    makeComment({ 'report.md': twoProblems, 'tickets.md': tickets });
  });

  it.each([
    '1. No Archive button.\n\n   **New:** I recommend one.\n\n   <img ',
    "2. Names are cut off.\n\n   **This PR's:** small.\n\n   <img ",
  ])('puts each line straight under its problem', (item) => {
    expect(comment()).toContain(item);
  });

  it('says the lines are not from the reviewer', () => {
    expect(comment()).toContain('added afterwards, not by the reviewer.');
  });

  it('says that merging accepts the recommended tickets', () => {
    expect(comment()).toContain('Merging this PR is a yes to each new ticket those lines recommend');
  });
});

describe.each([
  ['there is no file of ticket lines', {}],
  ['a number has no line', { 'tickets.md': '1. **New:** I recommend one.\n' }],
  ['a line runs on to a second', { 'tickets.md': '1. **New:** one.\n2. **New:** none\nyet.\n' }],
])('when %s', (_what, files) => {
  let result;

  beforeEach(() => {
    result = makeComment({ 'report.md': twoProblems, ...files });
  });

  it('exits with an error', () => {
    expect(result.status).toBe(1);
  });

  it('says which numbers need one', () => {
    expect(result.stderr).toContain('Wanted: 1, 2.');
  });

  it('writes no comment', () => {
    expect(existsSync(path.join(root, 'out', 'comment.md'))).toBe(false);
  });
});

const problem = ({ number, sentence, file }) =>
  `${number}. ${sentence}\n\n   <img src="${file}">\n\n   1. Press Staff.`;
const threeProblems = [
  '**Worth fixing**',
  problem({ number: 1, sentence: 'No Archive button.', file: 'known.png' }),
  '**Small things**',
  problem({ number: 2, sentence: 'Names are cut off.', file: 'screen-1.png' }),
  problem({ number: 3, sentence: 'The list jumps.', file: 'screen-1.png' }),
  '<details><summary>Everything it tried</summary>\n\nNothing\n\n</details>\n',
].join('\n\n');

describe('when some problems are known or decided against', () => {
  beforeEach(() => {
    const tickets = [
      '1. **Known:** #567 covers it.',
      "2. **This PR's:** small, with problem 3.",
      '3. **New:** goes with problem 2 and problem 3.',
    ].join('\n');
    makeComment({ 'report.md': threeProblems, 'tickets.md': tickets, 'known.png': 'picture' });
  });

  it('leaves out a known problem', () => {
    expect(comment()).not.toContain('No Archive button.');
  });

  it('drops a heading with nothing left under it', () => {
    expect(comment()).not.toContain('**Worth fixing**');
  });

  it.each(['1. Names are cut off.', '2. The list jumps.'])('numbers what is left with no gaps: "%s"', (item) => {
    expect(comment()).toContain(item);
  });

  it.each(["**This PR's:** small, with problem 2.", '**New:** goes with problem 1 and problem 2.'])(
    'moves a reference to another problem to its new number: "%s"',
    (line) => {
      expect(comment()).toContain(line);
    },
  );

  it('says how many were left out', () => {
    expect(comment()).toContain('1 known problem was left out');
  });

  it('does not upload a picture only a left-out problem used', () => {
    const uploaded = execFileSync('git', ['ls-tree', '-r', '--name-only', 'pr-screenshots'], {
      cwd: path.join(root, 'owner', 'repo.git'),
      encoding: 'utf8',
    });

    expect(uploaded).not.toContain('known.png');
  });

  it('keeps what follows the problems', () => {
    expect(comment()).toContain('Everything it tried');
  });
});

describe('when every problem is left out', () => {
  beforeEach(() => {
    const tickets = '1. **Known:** #567.\n2. **Decided against:** ADR-0004.\n';
    makeComment({ 'report.md': twoProblems, 'tickets.md': tickets });
  });

  it('says how many were left out', () => {
    expect(comment()).toContain('2 known problems were left out');
  });

  it('does not speak of lines under numbers', () => {
    expect(comment()).not.toContain('added afterwards');
  });
});

const missedPoint = '1. No Archive button. (Point 2 of what was asked is missing.)\n\n   <img src="screen-1.png">\n';

describe.each([
  ['a line has no mark', twoProblems, '1. #567 covers it.\n2. **New:** one.\n', 'needs one of these marks'],
  ['a known problem names no ticket', twoProblems, '1. **Known:** it has one.\n2. **New:** one.\n', 'must name'],
  ['a decision says no place', twoProblems, '1. **Decided against:** long ago.\n2. **New:** one.\n', 'must name'],
  ['a missing point is marked known', missedPoint, '1. **Known:** #567.\n', "mark it New or This PR's"],
  [
    'a line points at a left-out problem',
    twoProblems,
    '1. **Known:** #567.\n2. **New:** see problem 1.\n',
    "doesn't show",
  ],
])('when %s', (_what, report, tickets, reason) => {
  let result;

  beforeEach(() => {
    result = makeComment({ 'report.md': report, 'tickets.md': tickets });
  });

  it('says why no comment was made', () => {
    expect(result.stderr).toContain(reason);
  });

  it('writes no comment', () => {
    expect(existsSync(path.join(root, 'out', 'comment.md'))).toBe(false);
  });
});

describe.each([
  'points 1 and 2 of what was asked',
  'point 2',
  'problems 1, 2, and 3',
  'problem 1, 2',
  'problem 1 and 2',
  'problem 1, and 2',
  'problem 1 or 2',
  'problem 1 to 2',
  'problem 1 & 2',
  'problem 1-2',
])('when a line writes "%s"', (reference) => {
  let result;

  beforeEach(() => {
    result = makeComment({
      'report.md': twoProblems,
      'tickets.md': `1. **New:** one.\n2. **New:** see ${reference}.\n`,
    });
  });

  it('says how to write it', () => {
    expect(result.stderr).toContain('one number each time, as in "problem 2 and problem 3"');
  });

  it('writes no comment', () => {
    expect(existsSync(path.join(root, 'out', 'comment.md'))).toBe(false);
  });
});

describe('when the report shows a GIF', () => {
  beforeEach(() => {
    makeComment({ 'report.md': '<img src="screen-1.gif" width="240">\n', 'screen-1.gif': 'GIF89a' });
  });

  it('links the uploaded GIF', () => {
    expect(comment()).toMatch(/<img src="https:\/\/raw\.githubusercontent\.com\/\S+\/12\/screen-1\.gif" width="240">/);
  });
});

describe.each([
  ['the run completed', { 'reviewed-commit.txt': 'abc123\n' }, 'Browser review of #12 at abc123: finished\n'],
  ['the run failed', {}, null],
])('when %s', (_what, record, line) => {
  beforeEach(() => {
    makeComment({ 'report.md': 'No problems found.\n', ...record });
  });

  it('leaves the finished line only for a completed run', () => {
    const file = path.join(root, 'out', 'finished.txt');
    expect(existsSync(file) ? readFileSync(file, 'utf8') : null).toBe(line);
  });
});
