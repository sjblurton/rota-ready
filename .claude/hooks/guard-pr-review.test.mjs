import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const hook = path.join(import.meta.dirname, 'guard-pr-review.mjs');

function reviewStarted(args) {
  return {
    message: { content: [{ type: 'tool_use', id: 'review-1', name: 'Skill', input: { skill: 'code-review', args } }] },
  };
}

const reviewFinished = {
  message: { content: '<tool-use-id>review-1</tool-use-id>\n<status>completed</status>' },
};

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
    ['gh api graphql -f query="mutation { markPullRequestReadyForReview(input: {}) { clientMutationId } }"'],
  ])('blocks `%s` when no review has run', (command) => {
    expect(runHook(command).status).toBe(2);
  });

  it.each([
    ['gh pr create --draft --fill'],
    ['gh pr ready 12 --undo'],
    ['gh pr view 12'],
    ['git commit -m "gh pr ready 12"'],
  ])('lets `%s` run when no review has run', (command) => {
    expect(runHook(command).status).toBe(0);
  });

  it('lets the PR out of draft once its review has finished', () => {
    expect(runHook('gh pr ready 12', [reviewStarted('medium 12'), reviewFinished]).status).toBe(0);
  });

  it('blocks while the review is still running', () => {
    expect(runHook('gh pr ready 12', [reviewStarted('medium 12')]).status).toBe(2);
  });

  it('blocks when the finished review was of another PR', () => {
    expect(runHook('gh pr ready 12', [reviewStarted('medium 123'), reviewFinished]).status).toBe(2);
  });
});
