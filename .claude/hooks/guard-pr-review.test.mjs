import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const hook = path.join(import.meta.dirname, 'guard-pr-review.mjs');

function reviewStarted(skillArguments) {
  return {
    message: {
      content: [
        { type: 'tool_use', id: 'review-1', name: 'Skill', input: { skill: 'code-review', args: skillArguments } },
      ],
    },
  };
}

const reviewFinished = {
  message: { content: '<tool-use-id>review-1</tool-use-id>\n<status>completed</status>' },
};

function reviewResult(content) {
  return { message: { content: [{ type: 'tool_result', tool_use_id: 'review-1', content }] } };
}

describe('when an agent opens a PR or takes one out of draft', () => {
  let root;

  function fakeGh(script) {
    const gh = path.join(root, 'gh');
    writeFileSync(gh, `#!/bin/sh\n${script}\n`);
    chmodSync(gh, 0o755);
  }

  function pullRequestBodyIs(body) {
    writeFileSync(path.join(root, 'body.md'), body);
    fakeGh('echo "$@" > "$(dirname "$0")/asked"\ncat "$(dirname "$0")/body.md"');
  }

  function runHook(command, transcript = []) {
    const transcriptPath = path.join(root, 'transcript.jsonl');
    writeFileSync(transcriptPath, transcript.map((entry) => JSON.stringify(entry)).join('\n'));
    return spawnSync('node', [hook], {
      input: JSON.stringify({ tool_input: { command }, transcript_path: transcriptPath }),
      encoding: 'utf8',
      env: { ...process.env, PATH: `${root}${path.delimiter}${process.env.PATH}` },
    });
  }

  function readyWithBody(body) {
    pullRequestBodyIs(body);
    return runHook('gh pr ready 12', [reviewStarted('12'), reviewFinished]);
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'guard-review-'));
    pullRequestBodyIs('## Summary\n');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it.each([
    ['gh pr create --title "A change"'],
    ['cd /tmp && gh pr create --fill'],
    ['bash -c "gh pr create --fill"'],
    ['gh pr ready'],
    ['gh pr ready 12'],
    ['GH_REPO=a/b gh pr ready https://github.com/a/b/pull/12'],
    ['gh pr -R a/b ready 12'],
    ['gh -R a/b pr create --fill'],
    ['gh pr new --fill'],
    ['url="$(gh pr create --fill)"'],
    ['for n in 12; do gh pr ready $n; done'],
    ['if gh pr ready 12; then echo; fi'],
    ['bash -lc "gh pr ready 12"'],
    ['timeout -k 5 60 gh pr ready 12'],
    ['echo 12 | xargs gh pr ready'],
    ["bash <<'EOF'\ngh pr ready 12\nEOF"],
    ['gh pr create --draft --fill && gh pr create --fill'],
    ['gh api repos/a/b/pulls -f title=x -f head=y -f base=main'],
    ['gh api graphql -f query="mutation { markPullRequestReadyForReview(input: {}) { clientMutationId } }"'],
    ['gh api repos/a/b/pulls -XPOST'],
    ['gh api repos/a/b/pulls -ftitle=x -fhead=y -fbase=main'],
    ['gh api repos/a/b/pulls -Fbody=@body.md'],
    ['gh api repos/a/b/pulls -f"title=x"'],
    ['gh api repos/a/b/pulls -f title="Let GET through"'],
    ['gh api repos/a/b/pulls -f title="Refuse draft=true"'],
    ['gh api -f title=x repos/a/b/pulls;'],
    ['gh api -f title=x repos/a/b/pulls|cat'],
    ['gh api -f title=x repos/a/b/pulls>out.json'],
    ['url="$(gh api -f title=x repos/a/b/pulls)"'],
    ["cat <<'EOF' | bash\ngh pr ready 12\nEOF"],
  ])('blocks `%s` when no review has run', (command) => {
    expect(runHook(command).status).toBe(2);
  });

  it.each([
    ['gh pr create --draft --fill'],
    ['gh pr ready 12 --undo'],
    ['gh pr view 12'],
    ['gh pr create --title "One; two" \\\n  --draft'],
    ['url="$(gh pr create --fill --draft)"'],
    ["cat > body.md <<'EOF'\ngh pr ready 12\nEOF"],
    ['gh api repos/a/b/pulls/12/comments -f body=x'],
    ['gh api "repos/a/b/pulls?state=open"'],
    ['gh api repos/a/b/pulls -X GET -f state=open'],
    ['gh api repos/a/b/pulls -XGET -fstate=open'],
    ['gh api repos/a/b/pulls --method=GET -f state=open'],
    ['gh api repos/a/b/pulls -f title=x -F draft=true'],
    ['gh api repos/a/b/pulls -ftitle=x -fdraft=true'],
    ['gh api repos/a/b/pulls | cut -f1'],
    ["cat <<'EOF' | tee notes.md\ngh pr ready 12\nEOF"],
  ])('lets `%s` run when no review has run', (command) => {
    expect(runHook(command).status).toBe(0);
  });

  describe('when a command reads PRs through `gh api` beside another program', () => {
    const read = 'gh api "repos/a/b/pulls?state=open"';

    it.each([
      [`${read} | grep -F main`],
      [`${read} | grep -xF -f names.txt`],
      [`[ -f pulls.json ] || ${read}`],
      [`${read} && gh project item-edit --id x --field Status`],
      [`grep -F main names.txt; ${read}`],
      [`${read}\ngrep -F main names.txt`],
      [`gh api --paginate \\\n  repos/a/b/pulls | grep -F main`],
      [`gh api repos/a/b/pulls --jq '.[] | .title; .number' | grep -F main`],
      [`open="$(${read} | grep -F main)"`],
      [`# the Owner's PRs\n${read} | grep -F main`],
      [`prs=($(gh api repos/a/b/pulls)); grep -F x y`],
      [`if test -f pulls.json; then ${read}; fi`],
    ])('lets `%s` run', (command) => {
      expect(runHook(command).status).toBe(0);
    });
  });

  describe('when a command opens a PR through `gh api` without `draft=true`', () => {
    const write = 'gh api repos/a/b/pulls -f title=x -f head=y -f base=main';

    it.each([
      ['gh api -f title=x -f head=y repos/a/b/pulls'],
      ['gh api repos/a/b/pulls \\\n  -f title=x'],
      ['gh api repos/a/b/pulls -X POST'],
      ['gh api repos/a/b/pulls --input pr.json'],
      ['gh api repos/a/b/pulls --field title=x'],
      [`echo x | ${write}`],
      [`grep -F x y && ${write}`],
      ['gh api repos/a/b/pulls -H "Accept: a; b | c && d" -f title=x'],
      ['gh api repos/a/b/pulls -H $(cat h | head -1) -f title=x'],
      ['gh api repos/a/b/pulls -H ${A:-${B};x} -f title=x'],
      [`bash -c "${write}"`],
      [`url="$(${write})"`],
      ['url=repos/a/b/pulls\ngh api "$url" -f title=x'],
      ['echo repos/a/b/pulls | xargs -I{} gh api {} -f title=x'],
      ['echo -f title=x | xargs gh api repos/a/b/pulls'],
      ['args=(-f title=x -f head=y); gh api repos/a/b/pulls "${args[@]}"'],
      ['set -- -f title=x; gh api repos/a/b/pulls "$@"'],
      ['gh api repos/a/b/pulls $(echo -f title=x)'],
      ['cmd="gh api repos/a/b/pulls"; $cmd -f title=x -f head=y'],
      ["alias mk='gh api repos/a/b/pulls'\nmk -f title=x"],
      ['mk() { gh api repos/a/b/pulls "$@"; }; mk -f title=x'],
      ["eval 'gh api repos/a/b/pulls' -f title=x"],
      ['bash -c \'gh api repos/a/b/pulls "$@"\' _ -f title=x'],
      ['echo "gh api repos/a/b/pulls -f title=x" | sh'],
      ['M=POST; gh api repos/a/b/pulls -X$M'],
      ['gh api repos/a/b/pulls/1; a=api; gh $a repos/a/b/pulls -f title=x'],
      ['gh api repos/a/b/pulls --jq .grep -f title=x'],
      ['gh api repos/a/b/pulls --jq .test -f title=x'],
      ['gh project item-edit --id "$(gh api repos/a/b/pulls --field title=x)"'],
      ['gh project list; gh api repos/a/b/pulls --field title=x'],
    ])('blocks `%s`', (command) => {
      expect(runHook(command).status).toBe(2);
    });
  });

  it('lets the PR out of draft once its review has finished', () => {
    expect(runHook('gh pr ready 12', [reviewStarted('medium 12'), reviewFinished]).status).toBe(0);
  });

  it('lets the PR out of draft after a review that ran inside the session', () => {
    const ranInline = reviewResult('Launching skill: code-review');
    expect(runHook('gh pr ready 12', [reviewStarted('12'), ranInline]).status).toBe(0);
  });

  describe('when the agent waited for the review to finish', () => {
    it.each([
      ['no findings', '[]'],
      ['a finding', '[{ "file": "a.ts" }]'],
    ])('lets the PR out of draft after a review that lists %s', (_kind, findings) => {
      const result = reviewResult(
        `Skill "code-review" completed (forked execution).\n\nResult:\n\`\`\`json\n${findings}\n\`\`\``,
      );
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result]).status).toBe(0);
    });

    it('blocks after a review that could not read the PR', () => {
      const result = reviewResult(
        'Skill "code-review" completed (forked execution).\n\nResult:\nPull request 12 was not reviewed.',
      );
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result]).status).toBe(2);
    });

    it('blocks after a review that only started', () => {
      const result = reviewResult('Skill "code-review" launched (forked execution, running in the background).');
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result]).status).toBe(2);
    });
  });

  describe('when the review could not read the PR and reviewed the checked-out branch instead', () => {
    const otherBranchReview = 'Could not read GitHub pull request 12.\n```json\n[]\n```';

    it('blocks if the agent waited for it', () => {
      const result = reviewResult(`Skill "code-review" completed (forked execution).\n\nResult:\n${otherBranchReview}`);
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result]).status).toBe(2);
    });

    it('blocks if it finished in the background', () => {
      const result = { message: { content: `${reviewFinished.message.content}\n${otherBranchReview}` } };
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result]).status).toBe(2);
    });
  });

  describe('when the reviewed PR lists gaps or differences', () => {
    let result;

    describe.each([
      [
        'a table row',
        '### Differences left\n\n| Difference | Where it goes |\n| --- | --- |\n| Pink button | No ticket |',
        'Pink button | No ticket',
      ],
      ['a bullet', '**Product gaps left**\n\n- Reloading loses the result', 'Reloading loses the result'],
      [
        'a bare "leave"',
        'Differences left:\n\n| Difference | Why |\n|---|---|\n| Paler arrow | Leave |',
        'Paler arrow | Leave',
      ],
      [
        'a table under a lead-in sentence',
        'Gaps left, from reading the code:\n\nAll on a phone.\n\n- Focus is lost',
        'Focus is lost',
      ],
      [
        'a table with no heading above it',
        '| Difference left | Why |\n| --- | --- |\n| Larger arrow | Shared |',
        'Larger arrow | Shared',
      ],
      [
        'a second table under one heading',
        '## Differences left\n\nRota:\n\n- Wider (#5)\n\nStaff:\n\n- Taller',
        'Taller',
      ],
    ])('when %s has no ticket number or reason', (_kind, body, entry) => {
      beforeEach(() => {
        result = readyWithBody(body);
      });

      it('refuses, naming the entry and the format', () => {
        expect(result.status).toBe(2);
        expect(result.stderr).toContain(`  ${entry}\n`);
        expect(result.stderr).toContain('`Leave: <reason>`');
      });
    });

    describe.each([
      [
        'a ticket number or a reason on each',
        '### Differences left\n\n| Difference | Where it goes |\n| --- | --- |\n| Smaller titles | #1006 |\n| Names | Leave: test data |\n| Arrow | Leave: `ruled` draws it |\n\n### Product gaps left\n\n- Focus is lost (#12)',
      ],
      ['"None"', '### Differences left\n\nNone.\n\n### Product gaps left\n\n- None'],
      ['neither section', '## Summary\n\n- A change'],
      [
        'other bullets after a labelled list',
        'Differences left:\n\n- Wider (#5)\n\nRun on this branch:\n\n- typecheck passes',
      ],
      [
        'other bullets under the next heading',
        '### Differences left\n\n- Wider (#5)\n\n## Evidence\n\n- typecheck passes',
      ],
    ])('when the body has %s', (_kind, body) => {
      beforeEach(() => {
        result = readyWithBody(body);
      });

      it('lets the PR out of draft', () => {
        expect(result.status).toBe(0);
      });

      it('reads the body of that PR', () => {
        expect(readFileSync(path.join(root, 'asked'), 'utf8')).toContain('pr view 12 ');
      });
    });

    describe('when GitHub cannot be read', () => {
      beforeEach(() => {
        fakeGh('echo "HTTP 401: Bad credentials" >&2\nexit 1');
        result = runHook('gh pr ready 12', [reviewStarted('12'), reviewFinished]);
      });

      it('refuses with the error and what to run', () => {
        expect(result.status).toBe(2);
        expect(result.stderr).toContain('HTTP 401: Bad credentials');
        expect(result.stderr).toContain('gh pr view 12 --json body');
      });
    });
  });

  it('blocks while the review is still running', () => {
    expect(runHook('gh pr ready 12', [reviewStarted('medium 12')]).status).toBe(2);
  });

  it.each([['medium 123'], ['high 5 --max-findings 12'], ['medium /tmp/12-wt']])(
    'blocks when the finished review was of something else, `%s`',
    (skillArguments) => {
      expect(runHook('gh pr ready 12', [reviewStarted(skillArguments), reviewFinished]).status).toBe(2);
    },
  );
});
