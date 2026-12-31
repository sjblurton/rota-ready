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
    const tickets = '1. **Ticket:** #1393 covers it.\n2. **Ticket:** none yet.\n';
    makeComment({ 'report.md': twoProblems, 'tickets.md': tickets });
  });

  it.each([
    '1. No Archive button.\n\n   **Ticket:** #1393 covers it.\n\n   <img ',
    '2. Names are cut off.\n\n   **Ticket:** none yet.\n\n   <img ',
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
  ['a number has no line', { 'tickets.md': '1. **Ticket:** #1393 covers it.\n' }],
  ['a line runs on to a second', { 'tickets.md': '1. #1393 covers it.\n2. No ticket\nyet.\n' }],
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
