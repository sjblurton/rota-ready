import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-activity.sh');
const SINCE = '2026-12-21T12:00:00Z';
const BEFORE = '2026-12-21T11:59:00Z';
const AFTER = '2026-12-21T12:01:00Z';

const fakeGh = `#!/usr/bin/env bash
if [ -n "$GH_FAILS" ]; then echo "gh: not logged in" >&2; exit 1; fi
if [ "$1 $2" = "api user" ]; then echo owner; exit; fi
if [ "$1 $2" = "pr list" ]; then echo 7; exit; fi
for argument; do
  case $previous in --jq) filter=$argument ;; esac
  case $argument in
    *state=closed*) answer=closed ;;
    *issues/comments*) answer=comments ;;
    *pulls/comments*) answer=inline ;;
    *pulls/7/reviews*) answer=reviews ;;
  esac
  previous=$argument
done
polls=$(cat "$ANSWERS/polls" 2>/dev/null || echo 0)
if [ "$answer" = closed ]; then polls=$((polls + 1)); echo "$polls" > "$ANSWERS/polls"; fi
if [ "$polls" -lt 2 ] || [ ! -f "$ANSWERS/$answer.json" ]; then echo '[]'; else cat "$ANSWERS/$answer.json"; fi | jq -r "$filter"
`;

describe('pr-activity', () => {
  let root;

  function answer(name, items) {
    writeFileSync(path.join(root, 'answers', `${name}.json`), JSON.stringify(items));
  }

  function watch(scriptArguments = [SINCE], env = {}) {
    const { status, stdout, stderr } = spawnSync(script, scriptArguments, {
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        ANSWERS: path.join(root, 'answers'),
        PR_ACTIVITY_INTERVAL: '0',
        ...env,
      },
    });
    return { status, stdout, stderr };
  }

  function comment(body, { login = 'owner', at = AFTER } = {}) {
    return { user: { login }, created_at: at, html_url: 'https://example.test/c', body };
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'pr-activity-'));
    mkdirSync(path.join(root, 'answers'));
    writeFileSync(path.join(root, 'gh'), fakeGh, { mode: 0o755 });
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('waits, then says which PRs were merged and which were closed', () => {
    answer('closed', [
      { number: 5, title: 'Merged one', closed_at: AFTER, merged_at: AFTER },
      { number: 6, title: 'Closed one', closed_at: AFTER, merged_at: null },
      { number: 4, title: 'Merged earlier', closed_at: BEFORE, merged_at: BEFORE },
    ]);
    expect(watch()).toMatchObject({
      status: 0,
      stdout: 'MERGED #5 Merged one\nCLOSED #6 Closed one\n',
    });
  });

  it('prints only new comments the signed-in person wrote themselves', () => {
    answer('comments', [
      comment('An old one', { at: BEFORE }),
      comment('A bot', { login: 'github-actions[bot]' }),
      comment('*Written by Claude Code.*\n\nA reply'),
      comment('> *Written by Claude Code.*\n\nA quoted reply'),
      comment('Please change this'),
    ]);
    expect(watch()).toMatchObject({
      status: 0,
      stdout: 'COMMENT https://example.test/c\nPlease change this\n',
    });
  });

  it('prints an inline comment with its file and line', () => {
    answer('inline', [{ ...comment('Why this?'), path: 'src/a.ts', line: 3 }]);
    expect(watch().stdout).toBe('INLINE https://example.test/c src/a.ts:3\nWhy this?\n');
  });

  it('prints a review with a summary, and skips one that only holds inline comments', () => {
    const review = { user: { login: 'owner' }, submitted_at: AFTER };
    answer('reviews', [
      { ...review, state: 'COMMENTED', body: '' },
      { ...review, state: 'APPROVED', body: 'Nice' },
    ]);
    expect(watch().stdout).toBe('REVIEW #7 APPROVED\nNice\n');
  });

  it('refuses a time it cannot compare', () => {
    expect(watch(['yesterday'])).toMatchObject({
      status: 64,
      stderr: expect.stringContaining('Usage: pnpm pr:activity'),
    });
  });

  it('gives up and shows the error when GitHub keeps failing', () => {
    expect(watch([SINCE], { GH_FAILS: 'yes' })).toMatchObject({
      status: 2,
      stderr: expect.stringContaining('gh: not logged in'),
    });
  });
});
