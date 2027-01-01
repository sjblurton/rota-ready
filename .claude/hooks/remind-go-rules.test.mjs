import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const hook = path.join(import.meta.dirname, 'remind-go-rules.mjs');

function typed(command) {
  return {
    type: 'user',
    message: {
      role: 'user',
      content: `<command-message>${command}</command-message>\n<command-name>/${command}</command-name>`,
    },
  };
}

const quotedInToolResult = {
  type: 'user',
  message: { role: 'user', content: [{ type: 'tool_result', content: typed('go').message.content }] },
};

describe('when a session starts', () => {
  let root;

  // The fields Claude Code's hook reference gives a SessionStart hook.
  function runHook(entries, fields) {
    const transcriptPath = path.join(root, 'transcript.jsonl');
    writeFileSync(transcriptPath, entries.map((entry) => JSON.stringify(entry)).join('\n'));
    const input = {
      session_id: 'session',
      transcript_path: transcriptPath,
      cwd: root,
      hook_event_name: 'SessionStart',
      source: 'compact',
      ...fields,
    };
    return spawnSync('node', [hook], { input: JSON.stringify(input), encoding: 'utf8' });
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'remind-go-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('tells a condensed `/go` session which file to read again', () => {
    expect(runHook([typed('go')]).stdout).toContain('git show origin/main:.claude/skills/go/SKILL.md');
  });

  it.each([
    ['nobody typed `/go`', [typed('ship-ticket')], {}],
    ['`/go` only appears in a tool result', [quotedInToolResult], {}],
    ['`/go` only appears in the summary', [{ ...typed('go'), isCompactSummary: true }], {}],
    ['it was resumed, not condensed', [typed('go')], { source: 'resume' }],
    ['it is a sub-agent that was condensed', [typed('go')], { agent_id: 'agent-1' }],
  ])('says nothing when %s', (_when, entries, fields) => {
    const { status, stdout } = runHook(entries, fields);
    expect([status, stdout]).toEqual([0, '']);
  });
});
