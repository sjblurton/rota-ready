// Tells a `/go` coordinator to read its rules again after its context was condensed, because Claude Code then
// gives it back the copy of the skill from when `/go` was typed, which `main` may have moved past.
// Claude Code runs it on SessionStart after a compaction (.claude/settings.json) and adds what it prints to the
// context, so you don't run it yourself. It says nothing in a session where nobody typed `/go`, or in a sub-agent.
import { readFileSync } from 'node:fs';
import process from 'node:process';

const goCommand = '<command-name>/go</command-name>';
const reminder = [
  'This session is a `/go` coordinator, and its context was just condensed.',
  'The copy of the `go` skill you were given back dates from when `/go` was typed.',
  'Before your next step, run `git fetch -q && git show origin/main:.claude/skills/go/SKILL.md` and follow what it says now.',
  'Read any other skill file you are working from the same way.',
].join('\n');

// Only a typed command: the same words also turn up in summaries, tool results and quoted logs.
function isTypedGo(line) {
  if (!line.includes(goCommand)) {
    return false;
  }
  const { type, isCompactSummary, message } = JSON.parse(line);
  const content = message?.content;
  return type === 'user' && !isCompactSummary && typeof content === 'string' && content.startsWith('<command-');
}

let stdin = '';
for await (const chunk of process.stdin) {
  stdin += chunk;
}
const { source, agent_id: agentId, transcript_path: transcriptPath } = JSON.parse(stdin);

if (source === 'compact' && !agentId && readFileSync(transcriptPath, 'utf8').split('\n').some(isTypedGo)) {
  process.stdout.write(`${reminder}\n`);
}
