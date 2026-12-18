import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { shells, splitIntoSimpleCommands, takeAssignmentsAndPrefixes } from './shell-commands.mjs';

function readTranscript(transcriptPath) {
  try {
    return readFileSync(transcriptPath, 'utf8').split('\n');
  } catch {
    return [];
  }
}

function contentOf(line) {
  try {
    const content = JSON.parse(line).message?.content;
    return Array.isArray(content) ? content : [];
  } catch {
    return [];
  }
}

function hasFinishedReview(transcriptPath, pullRequest) {
  const lines = readTranscript(transcriptPath);
  const namesPullRequest = new RegExp(`(^|\\D)${pullRequest}(\\D|$)`);
  const reviewIds = lines
    .filter((line) => line.includes('"code-review"'))
    .flatMap(contentOf)
    .filter(
      ({ type, name, input }) =>
        type === 'tool_use' &&
        name === 'Skill' &&
        input?.skill === 'code-review' &&
        namesPullRequest.test(input.args ?? ''),
    )
    .map(({ id }) => id);
  return reviewIds.some((id) =>
    lines.some(
      (line) => line.includes(`<tool-use-id>${id}</tool-use-id>`) && line.includes('<status>completed</status>'),
    ),
  );
}

function findBlockedCommand(shellCommand, transcriptPath) {
  for (const { words: rawWords } of splitIntoSimpleCommands(shellCommand)) {
    const { command: words } = takeAssignmentsAndPrefixes(rawWords, new Map());
    const program = path.basename(words[0] ?? '');
    if (shells.has(program) && words.includes('-c')) {
      const blocked = findBlockedCommand(words[words.indexOf('-c') + 1] ?? '', transcriptPath);
      if (blocked) return blocked;
      continue;
    }
    if (program !== 'gh') continue;
    if (words.some((word) => word.includes('markPullRequestReadyForReview'))) {
      return { words, reason: 'use `gh pr ready <number>`, which checks for a review' };
    }
    const start = words.indexOf('pr');
    if (start === -1) continue;
    const [action, ...args] = words.slice(start + 1);
    if (action === 'create' && !args.some((arg) => arg === '--draft' || arg === '-d')) {
      return { words, reason: 'a PR opens as a draft, so add `--draft`' };
    }
    if (action !== 'ready' || args.includes('--undo')) continue;
    const pullRequest = args.map((arg) => /^(?:#|https:.*\/pull\/)?(\d+)$/.exec(arg)?.[1]).find(Boolean);
    if (!pullRequest) return { words, reason: 'name the PR by its number' };
    if (!hasFinishedReview(transcriptPath, pullRequest)) {
      return { words, reason: `this session has no finished code-review run on #${pullRequest}` };
    }
  }
  return null;
}

let stdin = '';
for await (const chunk of process.stdin) stdin += chunk;
const input = JSON.parse(stdin);
const blocked = findBlockedCommand(input.tool_input?.command ?? '', input.transcript_path ?? '');

if (blocked) {
  process.stderr.write(
    [
      `Blocked \`${blocked.words.slice(0, 5).join(' ')}\`: ${blocked.reason}.`,
      'A PR stays a draft until the `code-review` skill has finished on it, so the user never merges an unreviewed one.',
      'Run the skill with the PR number as its target, wait for its findings, fix them, then run `gh pr ready <number>`.',
    ].join('\n') + '\n',
  );
  process.exit(2);
}
