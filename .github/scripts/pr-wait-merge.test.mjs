import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-wait-merge.sh');

const fakeGh = `#!/usr/bin/env bash
if [ -n "$GH_FAILS" ]; then echo "gh: not logged in" >&2; exit 1; fi
polls=$(cat "$POLLS" 2>/dev/null || echo 0)
if [ "$2" = list ] && [[ "$*" == *title* ]]; then echo "  #2 Another change"; exit; fi
if [ "$2" = list ]; then echo 2; [ "$polls" -ge 2 ] && echo 1; exit 0; fi
echo $((polls + 1)) > "$POLLS"
if [ "$3" = 1 ] && [ "$polls" -ge 2 ]; then echo "$FINAL_STATE"; else echo OPEN; fi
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
    expect([status, stdout]).toEqual([0, 'Merged: #1\nStill open:\n  #2 Another change\n']);
  });

  it('notices the merge of a PR opened after the wait began', () => {
    const { status, stdout } = wait([], { FINAL_STATE: 'MERGED' });
    expect([status, stdout]).toEqual([0, 'Merged: #1\nStill open:\n  #2 Another change\n']);
  });

  it('fails when the named PR is closed without merging', () => {
    expect(wait(['1'], { FINAL_STATE: 'CLOSED' }).status).toBe(1);
  });

  it('gives up and shows the error when GitHub keeps failing', () => {
    const { status, stderr } = wait(['1'], { GH_FAILS: 'yes' });
    expect([status, stderr]).toEqual([2, expect.stringContaining('gh: not logged in')]);
  });
});
