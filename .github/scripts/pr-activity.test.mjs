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
if [ "$1" != api ] || [ "$2" = graphql ]; then echo "gh: GraphQL call" >&2; exit 1; fi
if [ "$2" = -i ]; then printf 'X-Ratelimit-Remaining: 0\\r\\nX-Ratelimit-Reset: 1798070880\\r\\n'; exit 1; fi
if [ -n "$RATE_LIMITED_TIMES" ]; then
  refused=$(cat "$ANSWERS/refused" 2>/dev/null || echo 0)
  if [ "$refused" -lt "$RATE_LIMITED_TIMES" ]; then
    echo $((refused + 1)) > "$ANSWERS/refused"
    echo "gh: API rate limit exceeded for user ID 1. (HTTP 403)" >&2
    exit 1
  fi
fi
if [ "$2" = user ]; then echo owner; exit; fi
if [[ "$*" == *state=open* ]]; then echo 7; exit; fi
for argument; do
  case $previous in --jq) filter=$argument ;; esac
  case $argument in
    *state=closed*'&page=1') answer=closed ;;
    *state=closed*) answer=closed-next ;;
    *issues/comments*) answer=comments ;;
    */reviews/*/comments*) answer=inline-\${argument#*pulls/}; answer=\${answer%%/*} ;;
    */reviews/*) answer=review-\${argument#*pulls/}; answer=\${answer%%/*} ;;
    */reviews*) answer=reviews-\${argument#*pulls/}; answer=\${answer%%/*} ;;
  esac
  previous=$argument
done
polls=$(cat "$ANSWERS/polls" 2>/dev/null || echo 0)
if [ "$answer" = closed ]; then polls=$((polls + 1)); echo "$polls" > "$ANSWERS/polls"; fi
if [ "$polls" -lt 2 ] || [ ! -f "$ANSWERS/$answer.json" ]; then echo '[]'; else cat "$ANSWERS/$answer.json"; fi | jq -r "$filter"
`;

function comment(body, { login = 'owner', at = AFTER } = {}) {
  return { user: { login }, created_at: at, html_url: 'https://example.test/c', body };
}

describe('pr-activity', () => {
  let root;

  function answer(name, items) {
    writeFileSync(path.join(root, 'answers', `${name}.json`), JSON.stringify(items));
  }

  function watch({ since = SINCE, env = {} } = {}) {
    const polls = path.join(root, 'answers', 'polls');
    rmSync(polls, { force: true });
    if (since === '--unsent') {
      writeFileSync(polls, '1');
    }
    const { status, stdout, stderr } = spawnSync(script, [since], {
      cwd: root,
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        GIT_DIR: path.join(root, '.git'),
        PATH: `${root}:${process.env.PATH}`,
        ANSWERS: path.join(root, 'answers'),
        PR_ACTIVITY_INTERVAL: '0',
        ...env,
      },
    });
    return { status, stdout, stderr };
  }

  function review(number, { state, body }) {
    const submitted = { id: 1, user: { login: 'owner' }, submitted_at: AFTER, state, body };
    answer(`reviews-${number}`, [submitted]);
    answer(`review-${number}`, submitted);
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'pr-activity-'));
    mkdirSync(path.join(root, 'answers'));
    writeFileSync(path.join(root, 'gh'), fakeGh, { mode: 0o755 });
    spawnSync('git', ['init', '--quiet', root], { env: { PATH: process.env.PATH } });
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
      stdout: expect.stringMatching(/^MERGED #5 Merged one\nCLOSED #6 Closed one\nNEXT .*\n$/),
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
      stdout: expect.stringMatching(/^COMMENT https:\/\/example\.test\/c\nPlease change this\nNEXT .*\n$/),
    });
  });

  it('still prints a quote reply to one of those', () => {
    const body = '> *Written by Claude Code.*\n> \n> A reply\n\nNo, change it';
    answer('comments', [comment(body)]);
    expect(watch().stdout).toContain('No, change it');
  });

  it('prints an inline comment drafted before the time, once its review is submitted', () => {
    review(7, { state: 'COMMENTED', body: '' });
    answer('inline-7', [{ ...comment('Why this?', { at: BEFORE }), id: 41, path: 'src/a.ts' }]);
    expect(watch().stdout).toMatch(/^INLINE https:\/\/example\.test\/c src\/a\.ts\nWhy this\?\nNEXT /);
  });

  describe('when a line comment is saved in a review that is not sent', () => {
    const draft = { ...comment('Why this?', { at: BEFORE }), id: 41, path: 'src/a.ts' };
    let first;

    function send({ body = '', comments = [draft] } = {}) {
      review(7, { state: 'COMMENTED', body });
      answer('inline-7', comments);
    }

    function nextSince() {
      return /\nNEXT (.*)\n$/.exec(first.stdout)[1];
    }

    beforeEach(() => {
      answer('reviews-7', [{ id: 1, user: { login: 'owner' }, state: 'PENDING' }]);
      answer('inline-7', [draft]);
      first = watch();
    });

    it('ends the watch and prints it, though it was saved before the time', () => {
      expect(first).toMatchObject({
        status: 0,
        stdout: expect.stringMatching(/^PENDING https:\/\/example\.test\/c src\/a\.ts\nWhy this\?\nNEXT .*\n$/),
      });
    });

    it('does not print it again while the review stays unsent', () => {
      answer('comments', [comment('Hello', { at: '2099-01-01T00:00:00Z' })]);
      expect(watch({ since: nextSince() }).stdout).not.toContain('Why this?');
    });

    it('does not print it again once the review is sent, but prints its message and newer comments', () => {
      send({ body: 'All sent', comments: [draft, { ...draft, id: 42, body: 'And this?' }] });
      answer('reviews-7', [
        { id: 1, user: { login: 'owner' }, state: 'COMMENTED', submitted_at: '2099-01-01T00:00:00Z' },
      ]);
      const { stdout } = watch({ since: nextSince() });
      expect(stdout).toMatch(
        /^REVIEW #7 COMMENTED\nAll sent\nINLINE https:\/\/example\.test\/c src\/a\.ts\nAnd this\?\nNEXT /,
      );
    });

    function sendLater(comments) {
      send({ comments });
      answer('reviews-7', [
        { id: 1, user: { login: 'owner' }, state: 'COMMENTED', submitted_at: '2099-01-01T00:00:00Z' },
      ]);
    }

    it('prints it again when its text is edited, once', () => {
      answer('inline-7', [{ ...draft, body: 'Why that?' }]);
      const edited = watch({ since: nextSince() });
      expect(edited.stdout).toMatch(/^PENDING .*\nWhy that\?\nNEXT /);
      answer('comments', [comment('Hello', { at: '2099-01-01T00:00:00Z' })]);
      expect(watch({ since: /\nNEXT (.*)\n$/.exec(edited.stdout)[1] }).stdout).not.toContain('Why that?');
    });

    it('prints it again when it was edited and then the review sent', () => {
      sendLater([{ ...draft, body: 'Why that?' }]);
      expect(watch({ since: nextSince() }).stdout).toMatch(/^INLINE .*\nWhy that\?\nNEXT /);
    });

    it('prints nothing for it when the review is sent unchanged', () => {
      sendLater([draft]);
      answer('comments', [comment('Hello', { at: '2099-01-01T00:00:00Z' })]);
      expect(watch({ since: nextSince() }).stdout).not.toContain('Why this?');
    });

    it('lists it for a new session after the one that printed it stopped', () => {
      expect(watch({ since: '--unsent' })).toMatchObject({
        status: 0,
        stdout: 'PENDING https://example.test/c src/a.ts\nWhy this?\n',
      });
    });

    it('prints it again for a run from before it was first printed', () => {
      expect(watch().stdout).toContain('Why this?');
    });
  });

  it('lists an unsent comment on a PR beyond the first page of closed ones, for --unsent only', () => {
    const now = new Date().toISOString();
    const long = '2020-01-01T00:00:00Z';
    answer(
      'closed',
      Array.from({ length: 50 }, (_, index) => ({ number: 100 + index, closed_at: long, updated_at: now })),
    );
    answer('closed-next', [{ number: 5, closed_at: now, merged_at: now, updated_at: now }]);
    answer('reviews-5', [{ id: 1, user: { login: 'owner' }, state: 'PENDING' }]);
    answer('inline-5', [{ ...comment('Why this?'), id: 41, path: 'src/a.ts' }]);
    expect(watch({ since: '--unsent' }).stdout).toBe('PENDING https://example.test/c src/a.ts\nWhy this?\n');
    answer('comments', [comment('Hello', { at: '2099-01-01T00:00:00Z' })]);
    expect(watch({ since: '2099-01-01T00:00:00Z' }).stdout).not.toContain('Why this?');
  });

  it('lists nothing, and exits, when there is no unsent comment', () => {
    answer('comments', [comment('Hello')]);
    expect(watch({ since: '--unsent' })).toMatchObject({ status: 0, stdout: '' });
  });

  it('looks at a PR merged in the last hour, before the time, for unsent comments', () => {
    const at = new Date(Date.now() - 600_000).toISOString();
    answer('closed', [{ number: 5, title: 'Merged one', closed_at: at, merged_at: at }]);
    answer('reviews-5', [{ id: 1, user: { login: 'owner' }, state: 'PENDING' }]);
    answer('inline-5', [{ ...comment('Why this?'), id: 41, path: 'src/a.ts' }]);
    expect(watch({ since: '2099-01-01T00:00:00Z' }).stdout).toMatch(/^PENDING .*\nWhy this\?\nNEXT /);
  });

  it('prints a review of a PR that was merged straight after it', () => {
    answer('closed', [{ number: 5, title: 'Merged one', closed_at: AFTER, merged_at: AFTER }]);
    review(5, { state: 'APPROVED', body: 'Rename it in a follow-up' });
    expect(watch().stdout).toMatch(/^MERGED #5 Merged one\nREVIEW #5 APPROVED\nRename it in a follow-up\nNEXT /);
  });

  it('ends with the time its last look started, for the next run', () => {
    const started = Math.floor(Date.now() / 1000) * 1000;
    answer('comments', [comment('Hello')]);
    const next = Date.parse(/\nNEXT (.*)\n$/.exec(watch().stdout)?.[1]);
    expect(next).toBeGreaterThanOrEqual(started);
    expect(next).toBeLessThanOrEqual(Date.now());
  });

  it('refuses a time it cannot compare', () => {
    expect(watch({ since: 'yesterday' })).toMatchObject({
      status: 64,
      stderr: expect.stringContaining('Usage: pnpm pr:activity'),
    });
  });

  it('names the limit and its reset time once, and waits past ten refusals', () => {
    answer('comments', [comment('Hello')]);
    expect(watch({ env: { RATE_LIMITED_TIMES: '12' } })).toMatchObject({
      status: 0,
      stdout: expect.stringContaining('Hello'),
      stderr: "GitHub's REST rate limit is used up; it resets at 00:08 UTC.\n",
    });
  });

  it('gives up and shows the error when GitHub keeps failing', () => {
    expect(watch({ env: { GH_FAILS: 'yes' } })).toMatchObject({
      status: 2,
      stderr: expect.stringContaining('gh: not logged in'),
    });
  });
});
