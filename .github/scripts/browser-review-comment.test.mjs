import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'browser-review-comment.mjs');

describe('when a report with a picture is made into a comment', () => {
  let root;
  let comment;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'review-comment-'));
    const remote = path.join(root, 'owner', 'repo.git');
    const clone = path.join(root, 'clone');
    execFileSync('git', ['init', '-q', '--bare', remote]);
    execFileSync('git', ['clone', '-q', remote, clone], { stdio: 'ignore' });
    mkdirSync(path.join(root, 'out'));
    writeFileSync(path.join(root, 'out', 'screen-1.png'), 'picture');
    writeFileSync(path.join(root, 'out', 'report.md'), '<img src="screen-1.png" width="240">\n');
    const identity = { GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@example.com' };
    const committer = { GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@example.com' };
    spawnSync('node', [script, '12', path.join(root, 'out')], {
      cwd: clone,
      env: { ...process.env, ...identity, ...committer },
    });
    comment = readFileSync(path.join(root, 'out', 'comment.md'), 'utf8');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('says who wrote it and links the uploaded picture', () => {
    expect(comment).toMatch(
      /^> \*Written by Claude Code\.\*\n\n<img src="https:\/\/raw\.githubusercontent\.com\/owner\/repo\/[0-9a-f]{40}\/12\/screen-1\.png" width="240">\n$/,
    );
  });
});
