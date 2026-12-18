import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-wait-merge.sh');

const fakeGh = `#!/usr/bin/env bash
if [ "$2" = list ] && [ "$4" = number ]; then printf '%s\\n' $OPEN_PRS; exit; fi
if [ "$2" = list ]; then echo "  #2 Another change"; exit; fi
polls=$(cat "$POLLS" 2>/dev/null || echo 0); echo $((polls + 1)) > "$POLLS"
if [ "$3" = 1 ] && [ "$polls" -ge 2 ]; then echo "$FINAL_STATE"; else echo OPEN; fi
`;

describe('pr-wait-merge', () => {
  let root;

  function wait(args, env) {
    return spawnSync(script, args, {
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

  it('waits for any open PR when none is named', () => {
    const { status, stdout } = wait([], { OPEN_PRS: '1 2', FINAL_STATE: 'MERGED' });
    expect([status, stdout]).toEqual([0, 'Merged: #1\nStill open:\n  #2 Another change\n']);
  });

  it('fails when the named PR is closed without merging', () => {
    expect(wait(['1'], { FINAL_STATE: 'CLOSED' }).status).toBe(1);
  });

  it('fails when no PR is open to wait for', () => {
    expect(wait([], { OPEN_PRS: '' }).status).toBe(1);
  });
});
