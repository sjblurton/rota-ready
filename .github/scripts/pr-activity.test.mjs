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
if [ "$2" = -i ]; then printf 'X-Ratelimit-Remaining: 0\\r\\nX-Ratelimit-Reset: 1798070880\\r\\n'; exit 1; fi
if [ -n "$RATE_LIMITED_TIMES" ]; then
  refused=$(cat "$ANSWERS/refused" 2>/dev/null || echo 0)
  if [ "$refused" -lt "$RATE_LIMITED_TIMES" ]; then
    echo $((refused + 1)) > "$ANSWERS/refused"
    echo "gh: API rate limit exceeded for user ID 1. (HTTP 403)" >&2
    exit 1
  fi
fi
polls=$(cat "$ANSWERS/polls" 2>/dev/null || echo 0)
if [ "$2" = user ]; then echo $((polls + 1)) > "$ANSWERS/polls"; echo owner; exit; fi
if [ "$2" = graphql ]; then
  if [ -n "$GRAPHQL_FAILS" ]; then echo "gh: $GRAPHQL_FAILS" >&2; exit 1; fi
  answer=pending-closed
  for argument; do
    case $previous in --jq) filter=$argument ;; esac
    case $argument in
      *'states: [OPEN]'*) answer=pending-open ;;
      cursor=second) next=-next ;;
    esac
    previous=$argument
  done
  page='{"pageInfo":{"hasNextPage":false},"nodes":[]}'
  if [ "$polls" -ge 2 ] && [ -f "$ANSWERS/$answer$next.json" ]; then page=$(cat "$ANSWERS/$answer$next.json"); fi
  echo "{\\"data\\":{\\"repository\\":{\\"pullRequests\\":$page}}}" | jq -r "$filter"
  exit
fi
if [[ "$*" == *state=open* ]]; then echo 7; exit; fi
for argument; do
  case $previous in --jq) filter=$argument ;; esac
  case $argument in
    *state=closed*) answer=closed ;;
    *issues/comments*) answer=comments ;;
    */reviews/*/comments*) answer=inline-\${argument#*pulls/}; answer=\${answer%%/*} ;;
    */reviews/*) answer=review-\${argument#*pulls/}; answer=\${answer%%/*} ;;
    */reviews*) answer=reviews-\${argument#*pulls/}; answer=\${answer%%/*} ;;
    */files*) answer=files-\${argument#*pulls/}; answer=\${answer%%/*} ;;
  esac
  previous=$argument
done
if [ "$polls" -lt "\${ANSWERS_FROM_POLL:-2}" ] || [ ! -f "$ANSWERS/$answer.json" ]; then echo '[]'; else cat "$ANSWERS/$answer.json"; fi | jq -r "$filter"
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

  function unsent(comments, { at = 'pending-open', updatedAt = new Date().toISOString(), more, next } = {}) {
    const nodes = comments.map(({ id, user, html_url, path: file, body }) => ({
      id: String(id),
      html_url,
      path: file,
      body,
      user,
    }));
    answer(at, {
      pageInfo: { hasNextPage: Boolean(next), endCursor: next },
      nodes: [
        {
          number: 7,
          updatedAt,
          reviews: { nodes: [{ comments: { pageInfo: { hasNextPage: Boolean(more) }, nodes } }] },
        },
      ],
    });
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

  describe('when a merged PR changed skills', () => {
    let result;

    beforeEach(() => {
      answer('closed', [{ number: 5, title: 'Merged one', closed_at: AFTER, merged_at: AFTER }]);
      answer('files-5', [
        { filename: '.claude/skills/go/SKILL.md' },
        { filename: 'apps/api/src/rota.ts' },
        { filename: '.claude/skills/tests-review/SKILL.md' },
      ]);
      result = watch();
    });

    it('names them, to be read again', () => {
      expect(result.stdout).toContain(
        '\n#5 changed skills, so read again from origin/main any you are using: .claude/skills/go/SKILL.md .claude/skills/tests-review/SKILL.md\n',
      );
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
      unsent([]);
      review(7, { state: 'COMMENTED', body });
      answer('inline-7', comments);
      answer('reviews-7', [
        { id: 1, user: { login: 'owner' }, state: 'COMMENTED', submitted_at: '2099-01-01T00:00:00Z' },
      ]);
    }

    function nextSince() {
      return /\nNEXT (.*)\n$/.exec(first.stdout)[1];
    }

    beforeEach(() => {
      unsent([draft]);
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
      const { stdout } = watch({ since: nextSince() });
      expect(stdout).toMatch(
        /^REVIEW #7 COMMENTED\nAll sent\nINLINE https:\/\/example\.test\/c src\/a\.ts\nAnd this\?\nNEXT /,
      );
    });

    it('prints it again when its text is edited, once', () => {
      unsent([{ ...draft, body: 'Why that?' }]);
      const edited = watch({ since: nextSince() });
      expect(edited.stdout).toMatch(/^PENDING .*\nWhy that\?\nNEXT /);
      answer('comments', [comment('Hello', { at: '2099-01-01T00:00:00Z' })]);
      expect(watch({ since: /\nNEXT (.*)\n$/.exec(edited.stdout)[1] }).stdout).not.toContain('Why that?');
    });

    it('prints it again when it was edited and then the review sent', () => {
      send({ comments: [{ ...draft, body: 'Why that?' }] });
      expect(watch({ since: nextSince() }).stdout).toMatch(/^INLINE .*\nWhy that\?\nNEXT /);
    });

    it('prints nothing for it when the review is sent unchanged', () => {
      send();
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

  it('lists nothing, and exits, when there is no unsent comment', () => {
    answer('comments', [comment('Hello')]);
    expect(watch({ since: '--unsent' })).toMatchObject({ status: 0, stdout: '' });
  });

  describe('when the unsent comment is on a merged PR', () => {
    const draft = { ...comment('Why this?'), id: 41, path: 'src/a.ts' };
    const printed = 'PENDING https://example.test/c src/a.ts\nWhy this?\n';

    it('ends the watch and prints it', () => {
      unsent([draft], { at: 'pending-closed' });
      expect(watch({ since: '2099-01-01T00:00:00Z' }).stdout).toContain(printed);
    });

    it('lists it from a later page while the PRs are under a week old', () => {
      unsent([], { at: 'pending-closed', next: 'second' });
      unsent([draft], { at: 'pending-closed-next' });
      expect(watch({ since: '--unsent' }).stdout).toBe(printed);
    });

    it('stops reading pages at a PR over a week old', () => {
      unsent([], { at: 'pending-closed', next: 'second', updatedAt: '2020-01-01T00:00:00Z' });
      unsent([draft], { at: 'pending-closed-next' });
      expect(watch({ since: '--unsent' })).toMatchObject({ status: 0, stdout: '' });
    });
  });

  it('exits with the error, and lists nothing, when pending reviews cannot be read', () => {
    expect(watch({ since: '--unsent', env: { GRAPHQL_FAILS: 'Something went wrong' } })).toMatchObject({
      status: 2,
      stdout: '',
      stderr: expect.stringContaining('gh: Something went wrong'),
    });
  });

  describe.each([
    ['is rate limited', 'API rate limit exceeded for user ID 1.', '2'],
    ['has failed more than ten times', 'Something went wrong', '13'],
  ])('when the pending read %s and a PR is merged', (_, error, mergedAtPoll) => {
    it('still reports the merge, and warns once', () => {
      answer('closed', [{ number: 5, title: 'Merged one', closed_at: AFTER, merged_at: AFTER }]);
      expect(watch({ env: { GRAPHQL_FAILS: error, ANSWERS_FROM_POLL: mergedAtPoll } })).toMatchObject({
        status: 0,
        stdout: expect.stringMatching(/^MERGED #5 Merged one\nNEXT .*\n$/),
        stderr: `Could not read unsent comments, so they are left out for now: gh: ${error}\n`,
      });
    });
  });

  describe('when a review holds 101 unsent comments', () => {
    const firstHundred = Array.from({ length: 100 }, (_, index) => ({
      ...comment(`Comment ${index + 1}.`),
      id: index + 1,
      path: 'src/a.ts',
    }));
    const missing = 'PENDING #7 has more than 100 unsent comments. Only the first 100 are read.\n';

    beforeEach(() => {
      unsent(firstHundred, { more: true });
    });

    it('lists the first 100 and says that more are missing', () => {
      const { status, stdout } = watch({ since: '--unsent' });
      expect(status).toBe(0);
      expect(stdout.match(/^Comment \d+\.$/gm)).toHaveLength(100);
      expect(stdout.endsWith(missing)).toBe(true);
    });

    it('reports the same while watching, once', () => {
      const first = watch();
      expect(first.stdout).toContain('Comment 100.\n');
      expect(first.stdout).toContain(missing);
      answer('comments', [comment('Hello', { at: '2099-01-01T00:00:00Z' })]);
      expect(watch({ since: /\nNEXT (.*)\n$/.exec(first.stdout)[1] }).stdout).not.toContain('PENDING');
    });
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
