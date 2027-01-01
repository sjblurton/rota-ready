import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const hook = path.join(import.meta.dirname, 'guard-pr-review.mjs');
const environmentWithoutGit = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);

const reviewBegan = '2026-01-01T12:00:00Z';

function reviewStarted(skillArguments, { startedAt = reviewBegan } = {}) {
  return {
    timestamp: startedAt,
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

function reviewResult(content, id = 'review-1') {
  return { message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } };
}

function foregroundResult(words) {
  return reviewResult(`Skill "code-review" completed (forked execution).\n\nResult:\n${words}`);
}

function notice(id, words, status = 'completed') {
  return `<task-notification>\n<tool-use-id>${id}</tool-use-id>\n<status>${status}</status>\n<result>${words}</result>\n</task-notification>`;
}

function notified(words) {
  return { message: { content: notice('review-1', words) } };
}

// A real log can hold several runs' notices in one line.
function notifiedTogether(...notices) {
  return { type: 'api-request-blob', message: { content: notices.join('\n') } };
}

function standardsReviewStarted(skillArguments) {
  return {
    timestamp: reviewBegan,
    message: {
      content: [
        {
          type: 'tool_use',
          id: 'standards-1',
          name: 'Skill',
          input: { skill: 'standards-review', args: skillArguments },
        },
      ],
    },
  };
}

function standardsReviewNotified(report) {
  return {
    message: {
      content: `<tool-use-id>standards-1</tool-use-id>\n<status>completed</status>\n<result>${report}</result>`,
    },
  };
}

const standardsReviewed = [
  standardsReviewStarted('12'),
  standardsReviewNotified('No findings.\n\nStandards review of #12: finished'),
];

function testsReviewedAt(startedAt) {
  return [
    {
      timestamp: startedAt,
      message: {
        content: [{ type: 'tool_use', id: 'tests-1', name: 'Skill', input: { skill: 'tests-review', args: '12' } }],
      },
    },
    {
      message: {
        content:
          '<tool-use-id>tests-1</tool-use-id>\n<status>completed</status>\n<result>Tests review of #12: finished</result>',
      },
    },
  ];
}

const testsReviewed = testsReviewedAt(reviewBegan);

const blastRadiusReviewed = [
  {
    timestamp: reviewBegan,
    message: {
      content: [{ type: 'tool_use', id: 'care-1', name: 'Skill', input: { skill: 'blast-radius-review', args: '12' } }],
    },
  },
  {
    message: {
      content:
        '<tool-use-id>care-1</tool-use-id>\n<status>completed</status>\n<result>Blast radius review of #12: finished</result>',
    },
  },
];

const reviewed = [reviewStarted('12'), reviewFinished, ...standardsReviewed];

function browserReviewStarted(skillArguments) {
  return {
    timestamp: reviewBegan,
    message: {
      content: [
        { type: 'tool_use', id: 'browser-1', name: 'Skill', input: { skill: 'browser-review', args: skillArguments } },
      ],
    },
  };
}

function commandPrinted(output) {
  return reviewResult(output, 'post-1');
}

const seenCommit = 'a'.repeat(40);

function reportPosted(commit = seenCommit) {
  return commandPrinted(`https://github.com/a/b/pull/12#issuecomment-1\nBrowser review of #12 at ${commit}: finished`);
}

const browserReviewed = [
  browserReviewStarted('12'),
  reviewResult('Launching skill: browser-review', 'browser-1'),
  reportPosted(),
];

function documentationReviewedAt(startedAt) {
  return [
    {
      timestamp: startedAt,
      message: {
        content: [{ type: 'tool_use', id: 'docs-1', name: 'Skill', input: { skill: 'docs-review', args: '12' } }],
      },
    },
    {
      message: {
        content:
          '<tool-use-id>docs-1</tool-use-id>\n<status>completed</status>\n<result>Docs review of #12: finished</result>',
      },
    },
  ];
}

const documentationReviewed = documentationReviewedAt(reviewBegan);

function codeReviewRound({ id, args, startedAt }) {
  return [
    {
      timestamp: startedAt,
      message: {
        content: [{ type: 'tool_use', id, name: 'Skill', input: { skill: 'code-review', args } }],
      },
    },
    { message: { content: `<tool-use-id>${id}</tool-use-id>\n<status>completed</status>` } },
  ];
}

// Lines copied from a real session log, cut down to what the hook reads. PR 1300 changed a journey test.
const realLog = readFileSync(path.join(import.meta.dirname, 'real-session-log.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line));

function git(directory, ...gitArguments) {
  const { status, stdout, stderr } = spawnSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...gitArguments],
    { cwd: directory, encoding: 'utf8', env: environmentWithoutGit },
  );
  if (status !== 0) {
    throw new Error(stderr);
  }
  return stdout.trim();
}

describe('when an agent opens a PR or takes one out of draft', () => {
  let root;
  let hookDirectory;

  function fakeGh(script) {
    const gh = path.join(root, 'gh');
    writeFileSync(gh, `#!/bin/sh\n${script}\n`);
    chmodSync(gh, 0o755);
  }

  function pullRequestBodyIs(body) {
    writeFileSync(path.join(root, 'body.md'), body);
    fakeGh(
      [
        'here="$(dirname "$0")"',
        'case "$*" in',
        '  *activity*) cat "$here/pushes.json" ;;',
        '  */files*) cat "$here/files.json" ;;',
        '  *pulls/12|*pulls/1300) cat "$here/details.json" ;;',
        '  *headRefOid*) cat "$here/head.json" ;;',
        '  *) echo "$@" > "$here/asked"; cat "$here/body.md" ;;',
        'esac',
      ].join('\n'),
    );
  }

  function branchWasPushed(...pushes) {
    const newestFirst = pushes.map(([after, timestamp]) => ({ after, timestamp })).toReversed();
    writeFileSync(path.join(root, 'pushes.json'), JSON.stringify(newestFirst));
    writeFileSync(
      path.join(root, 'head.json'),
      JSON.stringify({ headRefName: 'feature', headRefOid: newestFirst[0].after }),
    );
  }

  function pullRequestChanges(files, { previousPath } = {}) {
    const answer = files.map((file) => ({ filename: file, previous_filename: previousPath, changes: 1 }));
    writeFileSync(path.join(root, 'files.json'), JSON.stringify([answer]));
  }

  function pullRequestIsLabelled(...names) {
    writeFileSync(path.join(root, 'details.json'), JSON.stringify({ labels: names.map((name) => ({ name })) }));
  }

  function runHook(command, transcript = []) {
    const transcriptPath = path.join(root, 'transcript.jsonl');
    writeFileSync(transcriptPath, transcript.map((entry) => JSON.stringify(entry)).join('\n'));
    return spawnSync('node', [hook], {
      input: JSON.stringify({ tool_input: { command }, transcript_path: transcriptPath, cwd: hookDirectory }),
      encoding: 'utf8',
      env: { ...environmentWithoutGit, PATH: `${root}${path.delimiter}${process.env.PATH}` },
    });
  }

  function readyWithBody(body) {
    pullRequestBodyIs(body);
    return runHook('gh pr ready 12', reviewed);
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'guard-review-'));
    hookDirectory = root;
    pullRequestBodyIs('## Differences left\n\nNone\n\n## Product gaps left\n\nNone\n');
    pullRequestChanges(['apps/api/src/lib/clock.ts']);
    pullRequestIsLabelled();
    branchWasPushed(['reviewed-commit', '2026-01-01T11:00:00Z']);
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
    const transcript = [reviewStarted('medium 12'), reviewFinished, ...standardsReviewed];
    expect(runHook('gh pr ready 12', transcript).status).toBe(0);
  });

  it('lets the PR out of draft after a review that ran inside the session', () => {
    const ranInline = reviewResult('Launching skill: code-review');
    expect(runHook('gh pr ready 12', [reviewStarted('12'), ranInline, ...standardsReviewed]).status).toBe(0);
  });

  describe('when the agent waited for the review to finish', () => {
    it.each([
      ['no findings', '[]'],
      ['a finding', '[{ "file": "a.ts" }]'],
    ])('lets the PR out of draft after a review that lists %s', (_kind, findings) => {
      const result = reviewResult(
        `Skill "code-review" completed (forked execution).\n\nResult:\n\`\`\`json\n${findings}\n\`\`\``,
      );
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result, ...standardsReviewed]).status).toBe(0);
    });

    it('lets the PR out of draft after findings given in plain words', () => {
      const result = reviewResult(
        'Skill "code-review" completed (forked execution).\n\nResult:\n`.github/scripts/browser-review-comment.mjs:24` — important — "problem 2 plus 3" still gets through.',
      );
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result, ...standardsReviewed]).status).toBe(0);
    });

    it('blocks after a review that could not read the PR', () => {
      const result = reviewResult(
        'Skill "code-review" completed (forked execution).\n\nResult:\nPull request 12 was not reviewed.',
      );
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result, ...standardsReviewed]).status).toBe(2);
    });

    it('blocks after a review that only started', () => {
      const result = reviewResult('Skill "code-review" launched (forked execution, running in the background).');
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result, ...standardsReviewed]).status).toBe(2);
    });
  });

  describe.each([
    ['`(none)`', '(none)', 0],
    ['a line about the criteria', 'Criteria of #7: 1 not met', 0],
    ['an API error', 'API Error: 529 overloaded', 2],
    ['nothing', '', 2],
    ['a usage limit', "You've hit your usage limit. It resets at 5pm.", 2],
    ['a missing PR', 'There is no such pull request.', 2],
  ])('when a review the agent waited for answers with %s', (_what, words, status) => {
    let result;

    beforeEach(() => {
      result = runHook('gh pr ready 12', [reviewStarted('12'), foregroundResult(words), ...standardsReviewed]);
    });

    it('answers by whether the review finished', () => {
      expect(result.status).toBe(status);
    });
  });

  describe('when the review could not read the PR and reviewed the checked-out branch instead', () => {
    const otherBranchReview = 'Could not read GitHub pull request 12.\n```json\n[]\n```';

    it('blocks if the agent waited for it', () => {
      const result = reviewResult(`Skill "code-review" completed (forked execution).\n\nResult:\n${otherBranchReview}`);
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result, ...standardsReviewed]).status).toBe(2);
    });

    it('blocks if it finished in the background', () => {
      const result = { message: { content: `${reviewFinished.message.content}\n${otherBranchReview}` } };
      expect(runHook('gh pr ready 12', [reviewStarted('12'), result, ...standardsReviewed]).status).toBe(2);
    });
  });

  describe('when the reviewed PR lists gaps or differences', () => {
    let result;

    describe.each([
      [
        'a bullet with no verdict',
        '## Product gaps left\n\n- Reloading loses the result',
        '- Reloading loses the result',
      ],
      [
        'text after a label',
        '## Product gaps left\n\nNone, but reloading loses the result',
        'None, but reloading loses the result',
      ],
      [
        'text after the heading',
        '## Product gaps left: reloading loses the result',
        '## Product gaps left: reloading loses the result',
      ],
      ['a sub-heading', '## Differences left\n\n- #5: wider\n\n### Staff', '### Staff'],
      ['an indented table', '## Differences left\n\n  | Taller | Shared |', '  | Taller | Shared |'],
      [
        'an indented table after "None"',
        '## Differences left\n\nNone\n\n  | Taller | Shared |',
        '  | Taller | Shared |',
      ],
      ['a table', '## Differences left\n\n| Taller | #5 |', '| Taller | #5 |'],
      [
        'a wrapped line that is not indented',
        '## Product gaps left\n\n- #5: focus is lost\nand the toast stays',
        'and the toast stays',
      ],
      ['a hex colour', '## Differences left\n\n- The button is #000, not green', '- The button is #000, not green'],
      [
        '"annual leave:"',
        '## Product gaps left\n\n- No annual leave: shown on the Rota',
        '- No annual leave: shown on the Rota',
      ],
      ['a bare "Leave:"', '## Product gaps left\n\n- Leave:', '- Leave:'],
      [
        'a bullet with no verdict under the new heading',
        '## Left undone or unchecked\n\n- Focus is lost',
        '- Focus is lost',
      ],
      [
        'a bad line in an old list beside the new one',
        '## Left undone or unchecked\n\nNone\n\n## Product gaps left\n\n- Focus is lost',
        '- Focus is lost',
      ],
      [
        'the unfilled template',
        '## Left undone or unchecked\n\n<!-- None, or one bullet each. -->',
        '<!-- None, or one bullet each. -->',
      ],
      [
        'text after the attribution line',
        '## Left undone or unchecked\n\nNone\n\nhttps://claude.ai/code/session_1\nFocus is lost',
        'Focus is lost',
      ],
      [
        'an answer on the attribution line',
        '## Left undone or unchecked\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code) but focus is lost',
        '🤖 Generated with [Claude Code](https://claude.com/claude-code) but focus is lost',
      ],
      [
        'a bad line in the second list',
        '## Differences left\n\nNone\n\n## Product gaps left\n\n- Focus is lost',
        '- Focus is lost',
      ],
    ])('when the body has %s', (_kind, body, line) => {
      beforeEach(() => {
        result = readyWithBody(body);
      });

      it('refuses, naming the line and the format', () => {
        expect(result.status).toBe(2);
        expect(result.stderr).toContain(`  ${line}\n`);
        expect(result.stderr).toContain('`- Leave:`');
      });
    });

    describe.each([
      ['no list heading', '## Summary\n\n- A change', ['Left undone or unchecked']],
      ['only one heading', '## Product gaps left\n\nNone', ['Differences left']],
      [
        'the old titles',
        '### Differences left\n\nNone\n\n**Gaps**\n\n- Reloading loses the result',
        ['Left undone or unchecked'],
      ],
    ])('when the body has %s', (_kind, body, titles) => {
      beforeEach(() => {
        result = readyWithBody(body);
      });

      it('refuses, saying which heading to add', () => {
        expect(result.status).toBe(2);
        for (const title of titles) {
          expect(result.stderr).toContain(`No \`## ${title}\` heading. Add it, with \`None\``);
        }
      });
    });

    describe.each([
      ['nothing under the heading', '## Left undone or unchecked\n\n## Pictures\n\nNone'],
      [
        'only the attribution lines under it',
        '## Left undone or unchecked\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\nhttps://claude.ai/code/session_1',
      ],
    ])('when the body has %s', (_kind, body) => {
      beforeEach(() => {
        result = readyWithBody(body);
      });

      it('refuses, saying the section is empty', () => {
        expect(result.status).toBe(2);
        expect(result.stderr).toContain('Nothing under `## Left undone or unchecked`');
      });
    });

    describe.each([
      [
        'the new heading, answered, then the attribution lines',
        '## Left undone or unchecked\n\n- #12: focus is lost\n- Leave: unverified on an iPhone\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\nhttps://claude.ai/code/session_01Ab',
      ],
      [
        'a ticket number or a reason on each',
        '## Differences left\n\n- #1006: smaller titles\n- Leave: the names are test data\n\n## Product gaps left\n\n- #12: focus is lost',
      ],
      [
        'wrapped lines and sub-bullets, indented',
        '## Differences left\n\nNone\n\n## Product gaps left\n\n- #12: focus is lost\n  after a merge\n\n  - on a phone\n  - on a computer',
      ],
      [
        '"None" under each, with Windows line ends',
        '## Differences left\r\n\r\nNone\r\n\r\n## Product gaps left\r\n\r\nNone\r\n',
      ],
      [
        'other text under the next heading',
        '## Differences left\n\nNone\n\n## Product gaps left\n\nNone\n\n## Evidence\n\n- typecheck passes',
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

    describe.each([
      ['before', 'gh pr edit 12 --body-file body.md && gh pr ready 12'],
      ['after, with a repo option', 'gh pr ready 12; gh -R a/b pr edit 12 --body x'],
    ])('when the same command edits the PR %s', (_when, command) => {
      beforeEach(() => {
        result = runHook(command, reviewed);
      });

      it('refuses and says to run them separately', () => {
        expect(result.status).toBe(2);
        expect(result.stderr).toContain('as separate commands');
      });
    });

    describe('when GitHub cannot read the body', () => {
      beforeEach(() => {
        fakeGh(
          [
            'case "$*" in',
            '  */files*) cat "$(dirname "$0")/files.json" ;;',
            '  *pulls/12) cat "$(dirname "$0")/details.json" ;;',
            '  *) echo "HTTP 401: Bad credentials" >&2; exit 1 ;;',
            'esac',
          ].join('\n'),
        );
        result = runHook('gh pr ready 12', reviewed);
      });

      it('refuses with the error and what to run', () => {
        expect(result.status).toBe(2);
        expect(result.stderr).toContain('HTTP 401: Bad credentials');
        expect(result.stderr).toContain('gh pr view 12 --json body');
      });
    });
  });

  it('blocks while the review is still running', () => {
    expect(runHook('gh pr ready 12', [reviewStarted('medium 12'), ...standardsReviewed]).status).toBe(2);
  });

  it.each([['medium 123'], ['high 5 --max-findings 12'], ['medium /tmp/12-wt']])(
    'blocks when the finished review was of something else, `%s`',
    (skillArguments) => {
      const transcript = [reviewStarted(skillArguments), reviewFinished, ...standardsReviewed];
      expect(runHook('gh pr ready 12', transcript).status).toBe(2);
    },
  );

  describe.each([
    ['before', 'git push origin HEAD && gh pr ready 12'],
    ['with a folder option', 'git -C /tmp/wt push; gh pr ready 12'],
    ['after', 'gh pr ready 12 && git push'],
  ])('when the same command pushes %s', (_when, command) => {
    let result;

    beforeEach(() => {
      result = runHook(command, reviewed);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('says to run them separately', () => {
      expect(result.stderr).toContain('`git push` and `gh pr ready` as separate commands');
    });
  });

  describe('when the reviewed PR has no gaps to settle', () => {
    const noGaps = '## Left undone or unchecked\n\nNone\n';

    describe.each([
      ['nothing about merging', noGaps],
      ['the old Merge Danger line', `**Merge Danger:** easy to revert.\n\n${noGaps}`],
    ])('when the body has %s', (_kind, body) => {
      let result;

      beforeEach(() => {
        result = readyWithBody(body);
      });

      it('allows', () => {
        expect(result.status).toBe(0);
      });
    });
  });

  describe('when the PR has its code review but no standards review', () => {
    const codeReviewed = [reviewStarted('12'), reviewFinished];
    const finished = 'Standards review of #12: finished';

    it('refuses, naming the skill to run', () => {
      const result = runHook('gh pr ready 12', codeReviewed);
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('Code standards: the `standards-review` skill');
    });

    it('lets the PR out of draft after a standards review the agent waited for', () => {
      const waited = [standardsReviewStarted('12'), reviewResult(finished, 'standards-1')];
      expect(runHook('gh pr ready 12', [...codeReviewed, ...waited]).status).toBe(0);
    });

    it.each([['##12'], ['#https://github.com/a/b/pull/12']])(
      'lets the PR out of draft after a report that echoes the argument, `%s`',
      (echoed) => {
        const standards = [
          standardsReviewStarted('12'),
          standardsReviewNotified(`Standards review of ${echoed}: finished`),
        ];
        expect(runHook('gh pr ready 12', [...codeReviewed, ...standards]).status).toBe(0);
      },
    );

    it.each([
      ['only started', [standardsReviewStarted('12'), reviewResult('launched in the background', 'standards-1')]],
      ['ran in the session', [standardsReviewStarted('12'), reviewResult('Launching skill', 'standards-1')]],
      [
        'could not read the diff',
        [standardsReviewStarted('12'), standardsReviewNotified('Standards review of #12: not run, HTTP 401')],
      ],
      [
        'reported on another PR',
        [standardsReviewStarted('12'), standardsReviewNotified('Standards review of #123: finished')],
      ],
      ['reviewed another PR', [standardsReviewStarted('123'), standardsReviewNotified(finished)]],
    ])('blocks after a standards review that %s', (_how, standards) => {
      expect(runHook('gh pr ready 12', [...codeReviewed, ...standards]).status).toBe(2);
    });
  });

  describe.each([
    ['app code', ['apps/api/src/lib/clock.ts'], ['Bugs and spec', 'Code standards']],
    ['only a test', ['apps/api/src/__test__/rota.test.ts'], ['Bugs and spec', 'Tests']],
    ['only a journey', ['apps/web/e2e/rota.e2e.ts'], ['Bugs and spec', 'Tests']],
    [
      'code and its test',
      ['apps/api/src/lib/clock.ts', 'apps/api/src/app.test.ts'],
      ['Bugs and spec', 'Code standards', 'Tests'],
    ],
    [
      'a hook under .claude',
      ['.claude/hooks/guard-pr-review.mjs', 'README.md'],
      ['Bugs and spec', 'Code standards', 'Docs'],
    ],
    ['the Claude settings', ['.claude/settings.json'], ['Bugs and spec', 'Code standards']],
    ['a script under docs', ['docs/shots.ts'], ['Bugs and spec', 'Code standards']],
    ['nothing GitHub lists', [], ['Bugs and spec', 'Code standards', 'Tests', 'Docs', 'Browser, full test']],
    ['a page and a picture', ['README.md', 'docs/images/rota.webp'], ['Docs', 'Browser, quick look']],
    ['only pages for people', ['docs/hosting.md'], ['Docs']],
    ['only a skill', ['.claude/skills/go/SKILL.md'], ['Bugs and spec', 'Docs']],
    ['only an HTML mock-up', ['docs/mockups/rota/phone.html'], ['Bugs and spec']],
    ['a page and an HTML mock-up', ['README.md', 'docs/mockups/rota/phone.html'], ['Bugs and spec', 'Docs']],
    [
      'as many files as GitHub lists',
      Array.from({ length: 3000 }, () => 'README.md'),
      ['Bugs and spec', 'Code standards', 'Tests', 'Docs', 'Browser, full test', 'Blast radius'],
    ],
  ])('when the PR changes %s', (_what, files, names) => {
    let result;

    beforeEach(() => {
      pullRequestChanges(files);
      result = runHook('gh pr ready 12');
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the reviewers that are missing', () => {
      const named = [...result.stderr.matchAll(/^ {2}(.+): the `/gm)].map(([, name]) => name);
      expect(named).toEqual(names);
    });
  });

  describe.each([
    ['carries the `merge with care` label', ['apps/api/src/lib/clock.ts'], ['merge with care']],
    ['changes a migration and has no label yet', ['apps/api/prisma/migrations/1_a/migration.sql'], []],
  ])('when a PR that %s has no blast radius check', (_what, files, labels) => {
    let result;

    beforeEach(() => {
      pullRequestChanges(files);
      pullRequestIsLabelled(...labels);
      result = runHook('gh pr ready 12', reviewed);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the check', () => {
      expect(result.stderr).toContain('Blast radius: the `blast-radius-review` skill');
    });
  });

  function readyLabelledWithLines(lines) {
    pullRequestIsLabelled('merge with care');
    pullRequestBodyIs(`${lines.join('\n')}\n\nCloses #1\n\n## Left undone or unchecked\n\nNone\n`);
    return runHook('gh pr ready 12', [...reviewed, ...blastRadiusReviewed]);
  }

  const why = '> **Merge with care: it changes who can sign in.**';
  const threeLines = [
    '> - **What could go wrong:** nobody can sign in.',
    '> - **How to undo it:** revert the PR.',
    '> - **Check after merging:** sign in.',
  ];
  const careBlock = ['> [!CAUTION]', why, '>', ...threeLines];
  const allParts = ['Merge with care', 'What could go wrong', 'How to undo it', 'Check after merging'];

  describe.each([
    ['opens with the whole care box', careBlock],
    ['has a care box saved with Windows line endings', [careBlock.join('\r\n')]],
    ["has only the template's comment above the care box", ['<!-- How to fill this in. -->', '', ...careBlock]],
  ])('when a labelled PR with its check %s', (_what, lines) => {
    let result;

    beforeEach(() => {
      result = readyLabelledWithLines(lines);
    });

    it('lets the PR out of draft', () => {
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });
  });

  describe.each([
    ['nothing about care', [], allParts],
    ['the box under the ticket line', ['Closes #1', '', ...careBlock], allParts],
    ['the box inside a collapsed block', ['<details>', '', ...careBlock, '', '</details>'], allParts],
    ['a plain quote without the alert', careBlock.slice(1), allParts],
    ['no sentence saying why', ['> [!CAUTION]', ...threeLines], ['Merge with care']],
    ['a placeholder for why', ['> [!CAUTION]', '> **Merge with care: <why>.**', ...threeLines], ['Merge with care']],
    ['two of the three lines', careBlock.slice(0, -1), ['Check after merging']],
    ['a line outside the box', [...careBlock.slice(0, -1), '', threeLines[2]], ['Check after merging']],
    [
      'an unfilled placeholder',
      [...careBlock.slice(0, -2), '> - **How to undo it:** <the steps>', threeLines[2]],
      ['How to undo it'],
    ],
  ])('when a labelled PR with its check has %s', (_what, lines, missing) => {
    let result;

    beforeEach(() => {
      result = readyLabelledWithLines(lines);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names only the missing parts', () => {
      const named = [...result.stderr.matchAll(/^ {2}\*\*(.+):\*\*$/gm)].map(([, title]) => title);
      expect(named).toEqual(missing);
    });
  });

  describe("when a risky PR's description says why it needs no care", () => {
    const body = `## Left undone or unchecked\n\n- Leave: no \`merge with care\` label for \`apps/api/prisma/migrations/1_a/migration.sql\`, because it only renames.\n`;
    let result;

    beforeEach(() => {
      pullRequestChanges(['apps/api/prisma/migrations/1_a/migration.sql']);
      const owner = { login: 'owner' };
      const details = { base: { repo: { owner } }, user: owner, body, labels: [] };
      writeFileSync(path.join(root, 'details.json'), JSON.stringify(details));
      pullRequestBodyIs(body);
      result = runHook('gh pr ready 12', [...reviewed, ...standardsReviewed]);
    });

    it('lets the PR out of draft without the check or the box', () => {
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });
  });

  describe('when a changed test has no finished tests review', () => {
    let result;

    beforeEach(() => {
      pullRequestChanges(['apps/api/src/lib/clock.ts', 'apps/api/src/app.test.ts']);
      result = runHook('gh pr ready 12', reviewed);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names only the tests reviewer', () => {
      expect(result.stderr).toContain('Tests: the `tests-review` skill');
      expect(result.stderr).not.toContain('standards-review');
    });
  });

  describe.each([
    ['when a changed test has its tests review', ['apps/api/src/lib/clock.ts', 'apps/api/src/app.test.ts'], reviewed],
    ['when the PR changes only tests', ['apps/api/src/app.test.ts'], [reviewStarted('12'), reviewFinished]],
  ])('%s', (_when, files, otherReviews) => {
    let result;

    beforeEach(() => {
      pullRequestChanges(files);
      result = runHook('gh pr ready 12', [...otherReviews, ...testsReviewed]);
    });

    it('lets the PR out of draft', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a PR of only documentation has no docs review', () => {
    let result;

    beforeEach(() => {
      pullRequestChanges(['README.md']);
      result = runHook('gh pr ready 12', [reviewStarted('12'), reviewFinished]);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the docs reviewer', () => {
      expect(result.stderr).toContain('Docs: the `docs-review` skill');
    });
  });

  describe('when a PR of only documentation has its docs review', () => {
    let result;

    beforeEach(() => {
      pullRequestChanges(['README.md']);
      result = runHook('gh pr ready 12', documentationReviewed);
    });

    it('lets the PR out of draft', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when every file the PR changes is a picture the site serves', () => {
    let result;

    beforeEach(() => {
      pullRequestChanges(['apps/web/public/icon.svg']);
      result = runHook('gh pr ready 12');
    });

    it('asks only for the browser review', () => {
      const named = [...result.stderr.matchAll(/^ {2}(.+): the `/gm)].map(([, name]) => name);
      expect(named).toEqual(['Browser, quick look']);
    });
  });

  const triedBody = '## What the browser reviewer tried\n\nThe Rota held up.\n\n## Left undone or unchecked\n\nNone\n';
  const weekHook = 'apps/web/src/features/rota/hooks/use-week.ts';

  describe.each([
    ['styles', ['apps/web/src/index.css'], 'Browser, quick look'],
    ['a web hook', [weekHook], 'Browser, full test'],
  ])('when a PR that changes %s has no browser review', (_what, files, name) => {
    let result;

    beforeEach(() => {
      pullRequestChanges(files);
      pullRequestBodyIs(triedBody);
      result = runHook('gh pr ready 12', reviewed);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names only the browser reviewer and how far it looks', () => {
      const named = [...result.stderr.matchAll(/^ {2}(.+): the `/gm)].map(([, title]) => title);
      expect(named).toEqual([name]);
    });
  });

  describe.each([
    ['has posted its report', browserReviewed, 0],
    ['only started', browserReviewed.slice(0, 2), 2],
    [
      'failed and posted only its error',
      [browserReviewStarted('12'), commandPrinted('https://github.com/a/b/pull/12#issuecomment-1')],
      2,
    ],
    [
      'posted on another PR',
      [browserReviewStarted('12'), commandPrinted(`Browser review of #123 at ${seenCommit}: finished`)],
      2,
    ],
    [
      'printed a line with no commit',
      [browserReviewStarted('12'), commandPrinted('Browser review of #12: finished')],
      2,
    ],
    [
      'printed the line after a prefix',
      [browserReviewStarted('12'), commandPrinted(`12:Browser review of #12 at ${seenCommit}: finished`)],
      2,
    ],
    ['was of another PR', [browserReviewStarted('123'), reportPosted()], 2],
    ['was never started', [reportPosted()], 2],
    ['printed its line before it started', [reportPosted(), browserReviewStarted('12')], 2],
  ])('when the browser review %s', (_how, browser, status) => {
    let result;

    beforeEach(() => {
      pullRequestChanges([weekHook]);
      pullRequestBodyIs(triedBody);
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      result = runHook('gh pr ready 12', [...reviewed, ...browser]);
    });

    it('answers by whether this PR got its report', () => {
      expect(result.status).toBe(status);
    });
  });

  function readyAfterBrowserReview(body) {
    pullRequestChanges([weekHook]);
    pullRequestBodyIs(body);
    branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
    return runHook('gh pr ready 12', [...reviewed, ...browserReviewed]);
  }

  describe.each([
    ['no section for it', '## Left undone or unchecked\n\nNone\n'],
    ['nothing under its heading', '## What the browser reviewer tried\n\n## Left undone or unchecked\n\nNone\n'],
    [
      'only a comment under its heading',
      '## What the browser reviewer tried\n\n<!-- After the review. -->\n\n## Left undone or unchecked\n\nNone\n',
    ],
    [
      'only the attribution lines under it, as the last section',
      '## Left undone or unchecked\n\nNone\n\n## What the browser reviewer tried\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\nhttps://claude.ai/code/session_1\n',
    ],
  ])('when a browser-reviewed PR has %s', (_what, body) => {
    let result;

    beforeEach(() => {
      result = readyAfterBrowserReview(body);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the section', () => {
      expect(result.stderr).toContain('`## What the browser reviewer tried` is missing or empty');
    });
  });

  describe('when a browser-reviewed PR is described under the older headings', () => {
    let result;

    beforeEach(() => {
      result = readyAfterBrowserReview('## Test it yourself\n\n1. Open it.\n\n## Left undone or unchecked\n\nNone\n');
    });

    it('lets the PR out of draft', () => {
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });
  });

  describe('when a script was renamed into documentation', () => {
    let result;

    beforeEach(() => {
      pullRequestChanges(['docs/old-script.txt'], { previousPath: 'scripts/old.mjs' });
      result = runHook('gh pr ready 12', [reviewStarted('12'), reviewFinished]);
    });

    it('asks for a standards review', () => {
      expect(result.stderr).toContain('`standards-review` skill');
    });
  });

  describe('when GitHub cannot list the files', () => {
    let result;

    beforeEach(() => {
      fakeGh('echo "HTTP 401: Bad credentials" >&2\nexit 1');
      result = runHook('gh pr ready 12', reviewed);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('says why', () => {
      expect(result.stderr).toContain('HTTP 401: Bad credentials');
    });
  });

  describe('when a real session log holds the reviews of a PR that changes app code', () => {
    let result;

    beforeEach(() => {
      pullRequestBodyIs('## Left undone or unchecked\n\nNone\n');
      pullRequestChanges(['apps/api/src/lib/clock.ts']);
      branchWasPushed(['reviewed-commit', '2026-12-29T17:00:00Z']);
      result = runHook('gh pr ready 1300', realLog);
    });

    it('lets the PR out of draft', () => {
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });
  });

  describe('when a real session log holds the old reviews of a PR that changes a journey', () => {
    let result;

    beforeEach(() => {
      pullRequestChanges(['apps/web/e2e/staff-app-return.e2e.ts']);
      result = runHook('gh pr ready 1300', realLog);
    });

    it('asks only for the tests review', () => {
      const named = [...result.stderr.matchAll(/^ {2}(.+): the `/gm)].map(([, name]) => name);
      expect(named).toEqual(['Tests']);
    });
  });

  let remote;
  let work;
  let reviewedHead;

  function commit({ message, file, content = message }) {
    const target = path.join(remote, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
    git(remote, 'add', '.');
    git(remote, 'commit', '-qm', message);
  }

  function commitOnMain(file) {
    git(remote, 'checkout', '-q', 'main');
    commit({ message: 'feat: from main', file });
    git(remote, 'checkout', '-q', 'feature');
  }

  function push(timestamp = '2026-01-01T13:00:00Z') {
    const head = git(remote, 'rev-parse', 'feature');
    git(remote, 'update-ref', 'refs/pull/12/head', head);
    branchWasPushed([reviewedHead, '2026-01-01T11:00:00Z'], [head, timestamp]);
  }

  function ready(transcript = reviewed) {
    return runHook('gh pr ready 12', transcript);
  }

  function openReviewedBranch() {
    remote = path.join(root, 'remote');
    work = path.join(root, 'work');
    hookDirectory = work;
    mkdirSync(remote);
    git(remote, 'init', '-q', '-b', 'main');
    commit({ message: 'chore: start', file: 'apps/api/src/lib/clock.ts' });
    git(root, 'clone', '-q', remote, work);
    git(remote, 'checkout', '-qb', 'feature');
    commit({ message: 'feat: reviewed work', file: 'apps/api/src/rota.ts' });
    reviewedHead = git(remote, 'rev-parse', 'feature');
    push('2026-01-01T11:00:00Z');
  }

  describe('when app code was committed after the blast radius check began', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      pullRequestIsLabelled('merge with care');
      pullRequestBodyIs(
        '> [!CAUTION]\n> **Merge with care: a.**\n>\n> - **What could go wrong:** b.\n> - **How to undo it:** c.\n> - **Check after merging:** d.\n\n## Left undone or unchecked\n\nNone\n',
      );
      commit({ message: 'fix: later change', file: 'apps/api/src/rota.ts' });
      push();
      const startedAt = '2026-01-01T14:00:00Z';
      result = ready([
        reviewStarted('12', { startedAt }),
        reviewFinished,
        ...standardsReviewed,
        ...blastRadiusReviewed,
      ]);
    });

    it('asks for the check again', () => {
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('app code in #12 changed after its last blast-radius-review began');
    });
  });

  const webBody = '## What the browser reviewer tried\n\nIt held.\n\n## Left undone or unchecked\n\nNone\n';
  const afterReview = '2026-01-01T14:00:00Z';

  function openWebBranch() {
    openReviewedBranch();
    pullRequestChanges(['apps/web/src/rota.ts']);
    pullRequestBodyIs(webBody);
  }

  function readyAfterBrowserRuns(...commits) {
    return ready([
      reviewStarted('12', { startedAt: afterReview }),
      reviewFinished,
      ...standardsReviewed,
      browserReviewStarted('12'),
      ...commits.map((commit) => reportPosted(commit)),
    ]);
  }

  describe.each([
    ['web app code', 'apps/web/src/rota.ts'],
    ['the lock file', 'pnpm-lock.yaml'],
  ])('when %s was committed after the browser review', (_what, file) => {
    let result;

    beforeEach(() => {
      openWebBranch();
      commit({ message: 'fix: later change', file });
      push();
      result = readyAfterBrowserRuns(reviewedHead);
    });

    it('lets the PR out of draft', () => {
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });
  });

  describe('when a run of a commit that is not on the PR posts after one of a commit that is', () => {
    let result;

    beforeEach(() => {
      openWebBranch();
      result = readyAfterBrowserRuns(reviewedHead, git(remote, 'rev-parse', 'main'));
    });

    it('lets the PR out of draft', () => {
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
    });
  });

  describe('when a force push dropped the commit the browser review saw', () => {
    let result;

    beforeEach(() => {
      openWebBranch();
      git(work, 'fetch', '-q', 'origin', 'refs/pull/12/head');
      git(remote, 'reset', '-q', '--hard', 'HEAD~1');
      commit({ message: 'feat: rewritten work', file: 'apps/web/src/rota.ts' });
      push();
      result = readyAfterBrowserRuns(reviewedHead);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the commit the browser review saw', () => {
      expect(result.stderr).toContain(`the last browser-review of #12 saw ${reviewedHead}`);
    });

    it('asks for a new browser review', () => {
      expect(result.stderr).toContain('Run the `browser-review` skill with 12 as its target again');
    });
  });

  describe('when the browser review saw a commit that is not one of the PR', () => {
    let result;

    beforeEach(() => {
      openWebBranch();
      result = readyAfterBrowserRuns(git(remote, 'rev-parse', 'main'));
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('says whose commit it is not', () => {
      expect(result.stderr).toContain('which is not one of its commits');
    });
  });

  describe('when app code was committed after the review began', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commit({ message: 'fix: later change', file: 'apps/api/src/rota.ts' });
      push();
      result = ready();
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the commit', () => {
      expect(result.stderr).toContain(`${git(remote, 'log', '-1', '--format=%h', 'feature')} fix: later change`);
    });
  });

  describe('when the code review has run again after a later commit', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commit({ message: 'fix: later change', file: 'apps/api/src/rota.ts' });
      push();
      const startedAt = '2026-01-01T14:00:00Z';
      result = ready([reviewStarted('12', { startedAt }), reviewFinished, ...standardsReviewed]);
    });

    it('allows', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when the session log repeats the review call without a time', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      const { message } = reviewStarted('12');
      result = ready([...reviewed, { type: 'api-request-blob', message }]);
    });

    it('allows the unchanged PR', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a force push dropped a reviewed commit', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      git(work, 'fetch', '-q', 'origin', 'refs/pull/12/head');
      git(remote, 'reset', '-q', '--hard', 'HEAD~1');
      push();
      result = ready();
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('asks for a new review', () => {
      expect(result.stderr).toContain('was rewritten');
    });
  });

  describe.each([
    ['an API test', 'apps/api/src/__test__/rota.test.ts'],
    ['a test beside its file', 'packages/shared/src/rota/rota.test.ts'],
    ['a journey', 'apps/web/e2e/rota.e2e.ts'],
    ["CI's screenshot", 'apps/web/e2e/__screens__/rota.png'],
    ['a doc', 'docs/hosting.md'],
    ['an HTML mock-up', 'docs/mockups/rota/phone.html'],
  ])('when a later commit only changes %s', (_kind, file) => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commit({ message: 'chore: later change', file });
      push();
      result = ready();
    });

    it('allows', () => {
      expect(result.status).toBe(0);
    });
  });

  describe.each([
    ['a hook', '.claude/hooks/guard.mjs'],
    ['a workflow', '.github/workflows/ci.yml'],
    ['the Claude settings', '.claude/settings.json'],
  ])('when a later commit changes %s', (_kind, file) => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commit({ message: 'chore: later change', file });
      push();
      result = ready();
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });
  });

  describe('when main was merged cleanly', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commitOnMain('apps/api/src/staff.ts');
      git(remote, 'merge', '-q', '--no-edit', 'main');
      push();
      result = ready();
    });

    it('allows', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a merge of main edited app code to settle a conflict', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commitOnMain('apps/api/src/rota.ts');
      spawnSync('git', ['merge', '-q', 'main'], { cwd: remote, env: environmentWithoutGit });
      commit({ message: 'merge: settle the conflict', file: 'apps/api/src/rota.ts', content: 'both' });
      push();
      result = ready();
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('names the merge', () => {
      expect(result.stderr).toContain('merge: settle the conflict');
    });
  });

  describe('when GitHub cannot list the pushes', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      fakeGh(
        [
          'here="$(dirname "$0")"',
          'case "$*" in',
          '  *activity*) echo "HTTP 401: Bad credentials" >&2; exit 1 ;;',
          '  */files*) cat "$here/files.json" ;;',
          '  */pulls/12) cat "$here/details.json" ;;',
          '  *headRefOid*) cat "$here/head.json" ;;',
          '  *) cat "$here/body.md" ;;',
          'esac',
        ].join('\n'),
      );
      result = ready();
    });

    it('refuses with the reason', () => {
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('HTTP 401: Bad credentials');
    });
  });

  describe('when no push is as old as the review', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      const startedAt = '2026-01-01T09:00:00Z';
      result = ready([reviewStarted('12', { startedAt }), reviewFinished, ...standardsReviewed]);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('says no push is that old', () => {
      expect(result.stderr).toContain('no push to feature');
    });
  });

  function openBranchWithReviewedTest() {
    openReviewedBranch();
    pullRequestChanges(['apps/api/src/rota.ts', 'apps/api/src/rota.test.ts']);
  }

  describe('when a test was committed after the tests review began', () => {
    let result;

    beforeEach(() => {
      openBranchWithReviewedTest();
      commit({ message: 'test: later change', file: 'apps/api/src/rota.test.ts' });
      push();
      result = ready([...reviewed, ...testsReviewed]);
    });

    it('refuses', () => {
      expect(result.status).toBe(2);
    });

    it('asks for the tests review again', () => {
      expect(result.stderr).toContain('tests in #12 changed after its last tests-review began');
    });

    it('names the commit', () => {
      expect(result.stderr).toContain('test: later change');
    });
  });

  describe('when the tests review has run again after a later test commit', () => {
    let result;

    beforeEach(() => {
      openBranchWithReviewedTest();
      commit({ message: 'test: later change', file: 'apps/api/src/rota.test.ts' });
      push();
      result = ready([...reviewed, ...testsReviewedAt('2026-01-01T14:00:00Z')]);
    });

    it('allows', () => {
      expect(result.status).toBe(0);
    });
  });

  describe.each([
    ['began before a later change to a page', [], 2, 'pages in #12 changed after its last docs-review began'],
    ['has run again since that change', documentationReviewedAt('2026-01-01T14:00:00Z'), 0, ''],
  ])('when the docs review %s', (_what, laterReview, status, message) => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      pullRequestChanges(['docs/hosting.md']);
      commit({ message: 'docs: later change', file: 'docs/hosting.md' });
      push();
      result = ready([...documentationReviewed, ...laterReview]);
    });

    it('answers by whether the page was read again', () => {
      expect(result.status).toBe(status);
      expect(result.stderr).toContain(message);
    });
  });

  describe("when a later commit only adds CI's screenshot to a PR with reviewed tests", () => {
    let result;

    beforeEach(() => {
      openBranchWithReviewedTest();
      commit({ message: 'chore: screens', file: 'apps/web/e2e/__screens__/rota.png' });
      push();
      result = ready([...reviewed, ...testsReviewed]);
    });

    it('allows', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a clean merge of main brought a test after the tests review', () => {
    let result;

    beforeEach(() => {
      openBranchWithReviewedTest();
      commitOnMain('apps/api/src/staff.test.ts');
      git(remote, 'merge', '-q', '--no-edit', 'main');
      push();
      result = ready([...reviewed, ...testsReviewed]);
    });

    it('allows', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a force push dropped a commit the tests review saw', () => {
    let result;

    beforeEach(() => {
      openBranchWithReviewedTest();
      git(work, 'fetch', '-q', 'origin', 'refs/pull/12/head');
      git(remote, 'reset', '-q', '--hard', 'HEAD~1');
      push();
      result = ready([...reviewed, ...testsReviewed]);
    });

    it('asks for the tests review again', () => {
      expect(result.stderr).toContain('was rewritten after its last tests-review began');
    });
  });

  function codeReviewReporting(report) {
    return [
      reviewStarted('12 End with the line: Criteria of #7: <none, or how many> not met.'),
      {
        message: {
          content: `<tool-use-id>review-1</tool-use-id>\n<status>completed</status>\n<result>${report}</result>`,
        },
      },
    ];
  }

  describe.each([
    ['ends saying none of the ticket is not met', 'Closes #7', 'Criteria of #7: none not met', 0],
    ['ends saying one is not met', 'Closes #7', 'Criteria of #7: 1 not met', 2],
    ['lists no criteria', 'Part of #7', 'No findings.', 2],
    ['confirms only one of two tickets', 'Closes #7\nCloses #8', 'Criteria of #7: none not met', 2],
    ['lists no criteria and the PR names no ticket', '', 'No findings.', 0],
  ])('when the code review of a browser-reviewed PR %s', (_what, tickets, report, status) => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        `${tickets}\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n`,
      );
      result = runHook('gh pr ready 12', [...codeReviewReporting(report), ...standardsReviewed, ...browserReviewed]);
    });

    it('answers by whether every criterion was confirmed', () => {
      expect(result.status).toBe(status);
    });
  });

  const met = 'Criteria of #7: none not met';
  const unmet = 'Criteria of #7: 1 not met';

  describe.each([
    ['came back in the foreground', 'Closes #7', [foregroundResult(met)], 0],
    ['came back in the foreground with one not met', 'Closes #7', [foregroundResult(unmet)], 2],
    ['notified none not met, then one not met', 'Closes #7', [notified(met), notified(unmet)], 2],
    ['ends by correcting an earlier line', 'Closes #7', [notified(`${met}\n${unmet}`)], 2],
    [
      'shares a line with another that says none, and says one is not met',
      'Closes #7',
      [notifiedTogether(notice('review-1', unmet), notice('other-1', met))],
      2,
    ],
    [
      'shares a line with an earlier one that says none, and lists nothing',
      'Closes #7',
      [notifiedTogether(notice('other-1', met), notice('review-1', 'No findings.'))],
      2,
    ],
    [
      'says none on a line shared with another that says one is not met',
      'Closes #7',
      [notifiedTogether(notice('review-1', met), notice('other-1', unmet))],
      0,
    ],
    ['confirms the closed ticket and not its parent', 'Closes #7\nPart of #6', [notified(met)], 0],
    ['confirms one ticket of a PR that closes another', 'Closes #8\nPart of #7', [notified(met)], 2],
  ])('when the code review of a browser-reviewed PR %s', (_what, tickets, answers, status) => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        `${tickets}\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n`,
      );
      result = runHook('gh pr ready 12', [reviewStarted('12'), ...answers, ...standardsReviewed, ...browserReviewed]);
    });

    it('answers by what the last report says', () => {
      expect(result.status).toBe(status);
    });
  });

  describe('when a later round says one is not met after a full run said none', () => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        'Closes #7\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n',
      );
      result = runHook('gh pr ready 12', [
        reviewStarted('12'),
        notified(met),
        ...codeReviewRound({ id: 'later-1', args: `12 since commit ${seenCommit}`, startedAt: '2026-01-01T14:00:00Z' }),
        { message: { content: notice('later-1', unmet) } },
        ...standardsReviewed,
        ...browserReviewed,
      ]);
    });

    it('refuses on what the later round said', () => {
      expect(result.stderr).toContain("doesn't say that every acceptance criterion is met");
    });
  });

  describe('when the code review of a browser-reviewed PR ran inside the session', () => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        'Closes #7\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n',
      );
      result = runHook('gh pr ready 12', [
        reviewStarted('12'),
        reviewResult('Launching skill: code-review'),
        ...standardsReviewed,
        ...browserReviewed,
      ]);
    });

    it('says to run it so that its report comes back', () => {
      expect(result.stderr).toContain('through the Skill tool, so that its report comes back as a result');
    });
  });

  describe.each([
    ['failed, and another completed', notice('review-1', 'No findings.', 'failed'), notice('other-1', '(none)'), 2],
    [
      'completed, and another could not read its PR',
      notice('review-1', 'No findings.'),
      notice('other-1', 'Could not read GitHub pull request 99.'),
      0,
    ],
  ])('when one line says the code review %s', (_what, own, other, status) => {
    let result;

    beforeEach(() => {
      result = runHook('gh pr ready 12', [reviewStarted('12'), notifiedTogether(own, other), ...standardsReviewed]);
    });

    it('answers by what its own notice says', () => {
      expect(result.status).toBe(status);
    });
  });

  describe.each([
    ['closes it after other words', '**Fixes main.** Closes #7', 2],
    ['resolves it', 'This resolved: #7.', 2],
    ['is part of it, mid-sentence', 'This is part of #7.', 2],
    ['names it only in inline code', 'Never write `Closes #7` here.', 2],
    ['names it only in a code block', '```md\nCloses #7\n```', 2],
    ['names it only in a comment', '<!-- Closes #7 -->', 2],
    ['names it after a line that starts with inline code', '```inline``` text\n\nCloses #7', 2],
    ['names it after a fence opened on a list item', '- ```bash\n  pnpm test\n  ```\n\nCloses #7', 2],
    ['names no ticket beside a code block', '```bash\npnpm test\n```', 0],
  ])('when the body of a browser-reviewed PR %s', (_what, words, status) => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        `${words}\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n`,
      );
      result = runHook('gh pr ready 12', [
        reviewStarted('12'),
        notified('No findings.'),
        ...standardsReviewed,
        ...browserReviewed,
      ]);
    });

    it('answers by whether a ticket there goes unconfirmed', () => {
      expect(result.status).toBe(status);
    });
  });

  describe.each([
    ['fixes it after a code block with Windows line ends', '```\r\nx\r\n```\r\nFix #7'],
    ['quotes another ticket beside the one it closes', 'Closes #7\n\nNever write `Closes #8` here.'],
  ])('when a browser-reviewed PR that %s has that ticket confirmed', (_what, words) => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        `${words}\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n`,
      );
      result = runHook('gh pr ready 12', [
        reviewStarted('12'),
        notified('Criteria of #7: none not met'),
        ...standardsReviewed,
        ...browserReviewed,
      ]);
    });

    it('lets it through', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a browser-reviewed PR names its ticket only in code', () => {
    let result;

    beforeEach(() => {
      branchWasPushed([seenCommit, '2026-01-01T11:00:00Z']);
      pullRequestChanges(['apps/web/src/rota.ts']);
      pullRequestBodyIs(
        '`Closes #7`\n\n## What the browser reviewer tried\n\nIt held up.\n\n## Left undone or unchecked\n\nNone\n',
      );
      result = runHook('gh pr ready 12', [
        reviewStarted('12'),
        notified('Criteria of #7: none not met'),
        ...standardsReviewed,
        ...browserReviewed,
      ]);
    });

    it('says to put the ticket on a line of its own', () => {
      expect(result.stderr).toContain('on a line of its own outside code');
    });
  });

  describe("when a PR the browser reviewer doesn't go on lists no criteria", () => {
    let result;

    beforeEach(() => {
      result = readyWithBody('Closes #7\n\n## Left undone or unchecked\n\nNone\n');
    });

    it('lets the PR out of draft', () => {
      expect(result.status).toBe(0);
    });
  });

  let pushes;

  beforeEach(() => {
    pushes = [];
  });

  // GitHub lists every push, so each one stays beside the ones before it.
  function commitAndPush({ file, timestamp }) {
    commit({ message: `chore: change ${file}`, file, content: timestamp });
    const head = git(remote, 'rev-parse', 'feature');
    git(remote, 'update-ref', 'refs/pull/12/head', head);
    pushes.push([head, timestamp]);
    branchWasPushed([reviewedHead, '2026-01-01T11:00:00Z'], ...pushes);
    return head;
  }

  describe.each([
    [
      'reads on from the commit the full run saw',
      ({ seen }) => `low 12 Second round: review only the changes since commit ${seen}`,
      0,
    ],
    ['reads on from after the later change, without the word `commit`', ({ head }) => `12 since ${head}`, 2],
    ['reads on from after the later change', ({ head }) => `12 since commit ${head}`, 2],
    ['names a commit that is not on the PR', ({ offPullRequest }) => `12 since commit ${offPullRequest}`, 2],
  ])('when a later round %s', (_what, argumentsFor, status) => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      const head = commitAndPush({ file: 'apps/api/src/rota.ts', timestamp: '2026-01-01T13:00:00Z' });
      commitOnMain('apps/api/src/from-main.ts');
      const offPullRequest = git(remote, 'rev-parse', 'main');
      result = ready([
        ...reviewed,
        ...codeReviewRound({
          id: 'later-1',
          args: argumentsFor({ seen: reviewedHead, head, offPullRequest }),
          startedAt: '2026-01-01T14:00:00Z',
        }),
      ]);
    });

    it('answers by whether the change has been read', () => {
      expect(result.status).toBe(status);
    });
  });

  describe.each([
    ['app code', 'apps/api/src/staff.ts', 2],
    ['only a test', 'apps/api/src/staff.test.ts', 0],
  ])('when a later round starts after a commit of %s that no run read', (_what, file, status) => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      const unread = commitAndPush({ file, timestamp: '2026-01-01T13:00:00Z' });
      commitAndPush({ file: 'apps/api/src/rota.ts', timestamp: '2026-01-01T13:30:00Z' });
      result = ready([
        ...reviewed,
        ...codeReviewRound({ id: 'later-1', args: `12 since commit ${unread}`, startedAt: '2026-01-01T14:00:00Z' }),
      ]);
    });

    it('answers by whether the reviewer had to read it', () => {
      expect(result.status).toBe(status);
    });
  });

  describe('when each later round reads on from the one before', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      const second = commitAndPush({ file: 'apps/api/src/rota.ts', timestamp: '2026-01-01T13:00:00Z' });
      commitAndPush({ file: 'apps/api/src/staff.ts', timestamp: '2026-01-01T15:00:00Z' });
      result = ready([
        ...reviewed,
        ...codeReviewRound({
          id: 'later-1',
          args: `12 since commit ${reviewedHead}`,
          startedAt: '2026-01-01T14:00:00Z',
        }),
        ...codeReviewRound({ id: 'later-2', args: `12 since commit ${second}`, startedAt: '2026-01-01T16:00:00Z' }),
      ]);
    });

    it('lets the PR out of draft', () => {
      expect(result.status).toBe(0);
    });
  });

  describe('when a change followed the last later round', () => {
    let result;
    let second;

    beforeEach(() => {
      openReviewedBranch();
      second = commitAndPush({ file: 'apps/api/src/rota.ts', timestamp: '2026-01-01T13:00:00Z' });
      commitAndPush({ file: 'apps/api/src/staff.ts', timestamp: '2026-01-01T15:00:00Z' });
      result = ready([
        ...reviewed,
        ...codeReviewRound({
          id: 'later-1',
          args: `12 since commit ${reviewedHead}`,
          startedAt: '2026-01-01T14:00:00Z',
        }),
      ]);
    });

    it('says where the next round reads from', () => {
      expect(result.stderr).toContain(`12 since commit ${second.slice(0, 9)}`);
    });
  });

  describe('when what a later round saw was rewritten afterwards', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      commitAndPush({ file: 'apps/api/src/rota.ts', timestamp: '2026-01-01T13:00:00Z' });
      git(work, 'fetch', '-q', 'origin', 'refs/pull/12/head');
      git(remote, 'commit', '-q', '--amend', '-m', 'chore: reworded');
      const head = git(remote, 'rev-parse', 'feature');
      git(remote, 'update-ref', 'refs/pull/12/head', head);
      pushes.push([head, '2026-01-01T15:00:00Z']);
      branchWasPushed([reviewedHead, '2026-01-01T11:00:00Z'], ...pushes);
      result = ready([
        ...reviewed,
        ...codeReviewRound({
          id: 'later-1',
          args: `12 since commit ${reviewedHead}`,
          startedAt: '2026-01-01T14:00:00Z',
        }),
      ]);
    });

    it('says to read on from a commit still on the PR', () => {
      expect(result.stderr).toContain(`12 since commit ${reviewedHead.slice(0, 9)}`);
    });
  });

  describe('when the only finished run of a reviewer is a later round', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      result = ready([
        ...codeReviewRound({ id: 'later-1', args: `12 since commit ${reviewedHead}`, startedAt: reviewBegan }),
        ...standardsReviewed,
      ]);
    });

    it('refuses, naming the skill to run', () => {
      expect(result.stderr).toContain('the `code-review` skill');
    });
  });

  describe('when a later round follows a fix on a PR that needs care', () => {
    let result;

    beforeEach(() => {
      openReviewedBranch();
      pullRequestIsLabelled('merge with care');
      pullRequestBodyIs(
        '> [!CAUTION]\n> **Merge with care: a.**\n>\n> - **What could go wrong:** b.\n> - **How to undo it:** c.\n> - **Check after merging:** d.\n\n## Left undone or unchecked\n\nNone\n',
      );
      commitAndPush({ file: 'apps/api/src/rota.ts', timestamp: '2026-01-01T13:00:00Z' });
      result = ready([
        ...reviewed,
        ...blastRadiusReviewed,
        ...codeReviewRound({
          id: 'later-1',
          args: `12 since commit ${reviewedHead}`,
          startedAt: '2026-01-01T14:00:00Z',
        }),
      ]);
    });

    it('asks for a full run', () => {
      expect(result.stderr).toContain('This PR needs care, so the run is a full one');
    });

    it('asks for the code review again', () => {
      expect(result.stderr).toContain('app code in #12 changed after its last code-review began');
    });
  });

  describe('when the findings a later round carries name another PR', () => {
    let result;

    beforeEach(() => {
      result = runHook('gh pr ready 12', [
        ...codeReviewRound({
          id: 'other-1',
          args: '99 Check these findings: the same fault as #12 had',
          startedAt: reviewBegan,
        }),
        ...standardsReviewed,
      ]);
    });

    it('does not count as a run on that PR', () => {
      expect(result.stderr).toContain('the `code-review` skill');
    });
  });
});
