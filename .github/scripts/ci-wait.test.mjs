import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'ci-wait.sh');

const fakeGh = String.raw`#!/usr/bin/env bash
if [ "$1 $2" = "run view" ]; then cat "$ANSWERS/view.$3.json" 2>/dev/null || cat "$ANSWERS/view.json"; exit; fi
if [ "$1" != api ] || [ "$2" = graphql ]; then echo "gh: GraphQL call" >&2; exit 1; fi
if [ "$2" = -i ]; then printf 'X-Ratelimit-Remaining: 0\r\nX-Ratelimit-Reset: 1798070880\r\n'; exit 1; fi
for argument; do
  case $previous in --jq) filter=$argument ;; esac
  case $argument in
    */commits/main) name=main ;;
    */pulls/*) name=pull ;;
    */actions/runs*) name=runs ;;
    */check-runs*) name=check-runs ;;
    */status\?*) name=status ;;
  esac
  previous=$argument
done
call=$(($(cat "$ANSWERS/$name.calls" 2>/dev/null || echo 0) + 1))
echo "$call" > "$ANSWERS/$name.calls"
answer="$ANSWERS/$name.$call.json"
[ -f "$answer" ] || answer="$ANSWERS/$name.json"
if grep -qx '"rate limited"' "$answer"; then echo "gh: API rate limit exceeded for user ID 1. (HTTP 403)" >&2; exit 1; fi
jq -r "$filter" "$answer"
`;

function run(id, { status = 'completed', workflow = 1, path = '.github/workflows/ci.yml' } = {}) {
  return { id, status, path, check_suite_id: id, workflow_id: workflow, event: 'pull_request', name: 'CI' };
}

const dependabotRun = run(11, { workflow: 2, path: 'dynamic/dependabot/dependabot-updates' });

const careRun = run(12, { workflow: 3, path: '.github/workflows/merge-with-care.yml' });

function checkRun(name, conclusion, { suite = 10, at = '2026-12-24T00:00:00Z' } = {}) {
  return { name, status: 'completed', conclusion, check_suite: { id: suite }, started_at: at };
}

describe('ci-wait', () => {
  let root;
  let result;

  function answer(name, body) {
    writeFileSync(path.join(root, 'answers', `${name}.json`), JSON.stringify(body));
  }

  function answerRuns(...runs) {
    answer('runs', { workflow_runs: runs });
  }

  function answerChecks(...checkRuns) {
    answer('check-runs', { check_runs: checkRuns });
  }

  function wait({ target = '7', env = {} } = {}) {
    return spawnSync(script, [target], {
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        ANSWERS: path.join(root, 'answers'),
        CI_WAIT_INTERVAL: '0',
        ...env,
      },
    });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'ci-wait-'));
    mkdirSync(path.join(root, 'answers'));
    writeFileSync(path.join(root, 'gh'), fakeGh, { mode: 0o755 });
    answer('pull', { head: { sha: 'abc' } });
    answerRuns(run(10));
    answerChecks(checkRun('Formatting', 'success'));
    answer('status', { statuses: [] });
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when every check and commit status passed', () => {
    beforeEach(() => {
      answerChecks(checkRun('Formatting', 'success'), checkRun('Deploy', 'skipped'));
      answer('status', { statuses: [{ context: 'render', state: 'success' }] });
      result = wait();
    });

    it('lists them and succeeds', () => {
      expect([result.status, result.stdout]).toEqual([
        0,
        'Checks on PR #7 (abc):\n  SUCCESS   Formatting\n  SUCCESS   render\n  SKIPPED   Deploy\nCI passed.\n',
      ]);
    });
  });

  describe.each(['failure', 'cancelled'])('when a check ended in %s', (conclusion) => {
    beforeEach(() => {
      answerChecks(checkRun('Formatting', conclusion));
      result = wait();
    });

    it('fails', () => {
      expect([result.status, result.stdout]).toEqual([1, expect.stringContaining('CI failed.')]);
    });
  });

  describe('when a later run of the same workflow replaced a cancelled one', () => {
    beforeEach(() => {
      answerRuns(run(10), run(11));
      answerChecks(
        checkRun('Formatting', 'cancelled', { suite: 10 }),
        checkRun('Formatting', 'success', { suite: 11, at: '2026-12-24T00:01:00Z' }),
      );
      result = wait();
    });

    it('reports only the later check', () => {
      expect([result.status, result.stdout]).toEqual([
        0,
        'Checks on PR #7 (abc):\n  SUCCESS   Formatting\nCI passed.\n',
      ]);
    });
  });

  describe('when two workflows have a check of the same name', () => {
    beforeEach(() => {
      answerRuns(run(10), run(11, { workflow: 2 }));
      answerChecks(
        checkRun('Lint', 'failure', { suite: 10 }),
        checkRun('Lint', 'success', { suite: 11, at: '2026-12-24T00:01:00Z' }),
      );
      result = wait();
    });

    it('keeps both', () => {
      expect(result.status).toBe(1);
    });
  });

  describe('when the run finishes before its checks report', () => {
    beforeEach(() => {
      answer('check-runs.1', { check_runs: [] });
      result = wait();
    });

    it('waits for them rather than passing on an empty list', () => {
      expect(result.stdout).toMatch(/waiting for its checks to report\.\nChecks on PR #7/);
    });
  });

  describe('when the head moves during the wait', () => {
    beforeEach(() => {
      answer('pull.1', { head: { sha: 'old' } });
      answer('runs.1', { workflow_runs: [run(9, { status: 'in_progress' })] });
      result = wait();
    });

    it('follows the new commit', () => {
      expect(result.stdout).toContain('New head commit abc; waiting for its run.\nChecks on PR #7 (abc):');
    });
  });

  describe('when only the last look at the head is refused', () => {
    beforeEach(() => {
      answer('pull.2', 'rate limited');
      result = wait();
    });

    it('names the limit rather than saying the head moved', () => {
      expect(result.stdout).toMatch(/^GitHub's REST rate limit is used up.*\nChecks on PR #7/);
    });
  });

  describe('when no run ever starts', () => {
    beforeEach(() => {
      answerRuns();
      result = wait({ env: { CI_WAIT_NO_RUN_LIMIT: '0' } });
    });

    it('exits 2', () => {
      expect(result.status).toBe(2);
    });
  });

  describe.each(['success', 'failure'])(
    'when the only run on the commit is a merge-with-care one that ended in %s',
    (conclusion) => {
      beforeEach(() => {
        answerRuns(careRun);
        answerChecks(checkRun('Merge with care', conclusion, { suite: 12 }));
        result = wait({ env: { CI_WAIT_NO_RUN_LIMIT: '0' } });
      });

      it('exits 2 as no CI run started', () => {
        expect([result.status, result.stderr]).toEqual([2, expect.stringContaining('No CI run started on abc')]);
      });

      it('lists how that run ended', () => {
        expect(result.stdout).toContain(`${conclusion.toUpperCase().padEnd(9)} Merge with care`);
      });
    },
  );

  describe('when the CI run is created after the merge-with-care one finished', () => {
    beforeEach(() => {
      answer('runs.1', { workflow_runs: [careRun] });
      answerRuns(run(10), careRun);
      result = wait();
    });

    it('waits for CI', () => {
      expect(result.stdout).toMatch(/^No CI run on abc yet\.\nChecks on PR #7/);
    });
  });

  describe('when only the merge-with-care check has reported beside a finished CI run', () => {
    beforeEach(() => {
      answerRuns(run(10), careRun);
      answerChecks(checkRun('Formatting', 'success'), checkRun('Merge with care', 'success', { suite: 12 }));
      answer('check-runs.1', { check_runs: [checkRun('Merge with care', 'success', { suite: 12 })] });
      result = wait();
    });

    it("waits for CI's checks", () => {
      expect(result.stdout).toMatch(/waiting for its checks to report\.\nChecks on PR #7/);
    });
  });

  describe('when the merge-with-care run failed beside a passing CI run', () => {
    beforeEach(() => {
      answerRuns(run(10), careRun);
      answerChecks(checkRun('Formatting', 'success'), checkRun('Merge with care', 'failure', { suite: 12 }));
      result = wait();
    });

    it('fails', () => {
      expect([result.status, result.stdout]).toEqual([1, expect.stringContaining('CI failed.')]);
    });
  });

  describe.each(['pull', 'runs', 'check-runs'])('when a rate limit refuses the %s read', (name) => {
    beforeEach(() => {
      answer(`${name}.1`, 'rate limited');
      result = wait({ env: { CI_WAIT_NO_RUN_LIMIT: '0' } });
    });

    it('names the limit and its reset time, then reports the result', () => {
      expect([result.status, result.stdout]).toEqual([
        0,
        expect.stringMatching(/^GitHub's REST rate limit is used up; it resets at 00:08 UTC\.\n[^]*CI passed\.\n$/),
      ]);
    });
  });

  describe.each([
    ['success', 0, 'CI passed on main.'],
    ['failure', 1, 'CI failed on main.'],
  ])("when main's run ends in %s", (conclusion, status, verdict) => {
    beforeEach(() => {
      answer('main', { sha: 'abc' });
      answer('view', {
        workflowName: 'CI',
        conclusion,
        url: 'https://example.test/run',
        jobs: [{ name: 'Deploy API', conclusion }],
      });
      result = wait({ target: '--main' });
    });

    it('says so in its last line and exit code', () => {
      expect([result.status, result.stdout.trimEnd().split('\n').at(-1)]).toEqual([status, verdict]);
    });
  });

  describe("when a Dependabot update failed on main's commit beside a passing CI run", () => {
    beforeEach(() => {
      answer('main', { sha: 'abc' });
      answerRuns(run(10), dependabotRun);
      answer('view', { workflowName: 'CI', conclusion: 'success', url: 'https://example.test/ci', jobs: [] });
      answer('view.11', {
        workflowName: 'Dependabot Updates',
        conclusion: 'failure',
        url: 'https://example.test/dependabot',
        jobs: [],
      });
      result = wait({ target: '--main' });
    });

    it('reports only CI and passes', () => {
      expect([result.status, result.stdout]).toEqual([
        0,
        'Runs on main (abc):\n  CI: success https://example.test/ci\n  Deploy jobs:\nCI passed on main.\n',
      ]);
    });
  });

  describe("when the only run on main's commit is a Dependabot update", () => {
    beforeEach(() => {
      answer('main', { sha: 'abc' });
      answerRuns(dependabotRun);
      answer('view', {
        workflowName: 'Dependabot Updates',
        conclusion: 'success',
        url: 'https://example.test/dependabot',
        jobs: [],
      });
      result = wait({ target: '--main', env: { CI_WAIT_NO_RUN_LIMIT: '0' } });
    });

    it('exits 2 rather than passing without a CI run', () => {
      expect([result.status, result.stdout]).toEqual([2, expect.not.stringContaining('CI passed')]);
    });
  });
});
