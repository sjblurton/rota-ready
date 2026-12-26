import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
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

  function runHook(command, transcript = []) {
    const transcriptPath = path.join(root, 'transcript.jsonl');
    writeFileSync(transcriptPath, transcript.map((entry) => JSON.stringify(entry)).join('\n'));
    return spawnSync('node', [hook], {
      input: JSON.stringify({ tool_input: { command }, transcript_path: transcriptPath }),
      encoding: 'utf8',
    });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'guard-review-'));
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
      [`${read}; gh api repos/a/b/issues/1/comments -f body=x`],
      [`# the Owner's PRs\n${read} | grep -F main`],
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
      [`echo x | ${write}`],
      [`cd /tmp && ${write}`],
      [`gh api repos/a/b/pulls; ${write}`],
      [`${write} | grep draft=true`],
      [`${write} && echo GET`],
      ['gh api repos/a/b/pulls -H "Accept: a; b | c && d" -f title=x'],
      ["gh api repos/a/b/pulls --jq '.a | .b' -f title=x"],
      [String.raw`gh api repos/a/b/pulls -H a\;b -f title=x`],
      ['gh api repos/a/b/pulls -H $(cat h | head -1) -f title=x'],
      ['gh api repos/a/b/pulls -H `cat h | head -1` -f title=x'],
      ['gh api repos/a/b/pulls -H "$(echo ")"; echo)" -f title=x'],
      ['gh api repos/a/b/pulls -H ${ACCEPT:-a;b} -f title=x'],
      ["# it's new\ngh api repos/a/b/pulls -H 'a;b' -f title=x"],
      [`# then \\\n${write}`],
      [`echo ")" ) ; ${write}`],
      [`bash -c "${write}"`],
      [`url="$(${write})"`],
      ['url=repos/a/b/pulls\ngh api "$url" -f title=x'],
      ['echo repos/a/b/pulls | xargs -I{} gh api {} -f title=x'],
      ['echo repos/a/b/pulls | xargs gh api -f title=x'],
      ['echo -f title=x | xargs gh api repos/a/b/pulls'],
      ['args=(-f title=x -f head=y); gh api repos/a/b/pulls "${args[@]}"'],
      ['args=( -f title=x ); gh api repos/a/b/pulls $args'],
      ['set -- -f title=x; gh api repos/a/b/pulls "$@"'],
      ['gh api repos/a/b/pulls $(echo -f title=x)'],
    ])('blocks `%s`', (command) => {
      expect(runHook(command).status).toBe(2);
    });

    it.each([
      ['cmd="gh api repos/a/b/pulls"; $cmd -f title=x -f head=y'],
      ["alias mk='gh api repos/a/b/pulls'\nmk -f title=x"],
      ['mk() { gh api repos/a/b/pulls "$@"; }; mk -f title=x'],
      ['function mk {\n  gh api repos/a/b/pulls "$@"\n}\nmk -f title=x'],
      ['c=(gh api repos/a/b/pulls); "${c[@]}" -f title=x'],
      ["eval 'gh api repos/a/b/pulls' -f title=x"],
      ['bash -c \'gh api repos/a/b/pulls "$@"\' _ -f title=x'],
      ["cat <<'EOF' | bash\ngh api repos/a/b/pulls -f title=x\nEOF"],
      ['bash -s -- -f title=x <<\'EOF\'\ngh api repos/a/b/pulls "$@"\nEOF'],
      ['echo "gh api repos/a/b/pulls -f title=x" | sh'],
      ['cmd=$(echo gh api repos/a/b/pulls); $cmd -f title=x'],
      ['gh api repos/a/b/pulls; c=gh; $c api repos/a/b/pulls -f title=x'],
    ])('blocks `%s`, where the words are stored and run later', (command) => {
      expect(runHook(command).status).toBe(2);
    });

    it.each([
      ['cd /tmp && GH_REPO=a/b time gh api repos/a/b/pulls | grep -F main'],
      ['if gh api repos/a/b/pulls; then grep -F main names.txt; fi'],
    ])('lets the read `%s` run', (command) => {
      expect(runHook(command).status).toBe(0);
    });

    it.each([['gh api repos/a/b/pulls -f draft=true -f title=x'], ['gh api -X GET repos/a/b/pulls -f state=open']])(
      'lets `%s` run',
      (command) => {
        expect(runHook(command).status).toBe(0);
      },
    );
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
