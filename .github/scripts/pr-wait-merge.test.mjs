import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-wait-merge.sh');

const fakeGh = String.raw`#!/usr/bin/env bash
if [ -n "$GH_FAILS" ]; then echo "gh: not logged in" >&2; exit 1; fi
if [ "$1" != api ] || [ "$2" = graphql ]; then echo "gh: GraphQL call" >&2; exit 1; fi
if [ "$2" = -i ]; then printf 'X-Ratelimit-Remaining: 0\r\nX-Ratelimit-Reset: 1798070880\r\n'; exit 1; fi
if [ -n "$RATE_LIMITED" ] && [ ! -f "$POLLS.refused" ]; then
  touch "$POLLS.refused"
  echo "gh: API rate limit exceeded for user ID 1. (HTTP 403)" >&2
  exit 1
fi
polls=$(cat "$POLLS" 2>/dev/null || echo 0)
for argument; do
  case $previous in --jq) filter=$argument ;; esac
  case $argument in */pulls*) path=$argument ;; esac
  previous=$argument
done
merged_at=null
state=open
if [[ $path == *state=open* ]]; then
  if [[ $filter == *title* ]]; then answer='[{"number":2,"title":"Another change","draft":true}]'
  elif [ "$polls" -ge 2 ]; then answer='[{"number":2},{"number":1}]'
  else answer='[{"number":2}]'; fi
  jq -r "$filter" <<<"$answer"
  exit
fi
echo $((polls + 1)) > "$POLLS"
if [[ $path == */1 ]] && [ "$polls" -ge 2 ]; then
  state=closed
  [ "$FINAL_STATE" = MERGED ] && merged_at='"2026-12-24T00:00:00Z"'
fi
jq -n --arg state "$state" --argjson merged_at "$merged_at" '$ARGS.named' | jq -r "$filter"
`;

describe('pr-wait-merge', () => {
  let root;

  function wait(scriptArguments, env) {
    return spawnSync(script, scriptArguments, {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        POLLS: path.join(root, 'polls'),
        PR_WAIT_INTERVAL: '0',
        ...env,
      },
    });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'pr-wait-'));
    writeFileSync(path.join(root, 'gh'), fakeGh, { mode: 0o755 });
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('waits for the named PR to merge, then lists the PRs still open', () => {
    const { status, stdout } = wait(['1'], { FINAL_STATE: 'MERGED' });
    expect([status, stdout]).toEqual([0, 'Merged: #1\nStill open:\n  #2 Another change (draft)\n']);
  });

  it('notices the merge of a PR opened after the wait began', () => {
    const { status, stdout } = wait([], { FINAL_STATE: 'MERGED' });
    expect([status, stdout]).toEqual([0, 'Merged: #1\nStill open:\n  #2 Another change (draft)\n']);
  });

  it('fails when the named PR is closed without merging', () => {
    expect(wait(['1'], { FINAL_STATE: 'CLOSED' }).status).toBe(1);
  });

  it('names the limit and its reset time, then carries on waiting', () => {
    const { status, stderr } = wait(['1'], { FINAL_STATE: 'MERGED', RATE_LIMITED: 'yes' });
    expect([status, stderr]).toEqual([0, "GitHub's REST rate limit is used up; it resets at 00:08 UTC.\n"]);
  });

  it('gives up and shows the error when GitHub keeps failing', () => {
    const { status, stderr } = wait(['1'], { GH_FAILS: 'yes' });
    expect([status, stderr]).toEqual([2, expect.stringContaining('gh: not logged in')]);
  });
});
