import { readFileSync } from 'node:fs';
import process from 'node:process';

const heredocBody = /(^|\n)([^\n]*)<<-?\s*(['"]?)(\w+)\3([^\n]*)\n[\s\S]*?\n\s*\4(?=\n|$)/g;
const startsShell = /\b(?:ba|z)?sh\b/;
const pullRequestCommand = /\bgh\s+(?:-\S+\s+(?:\S+\s+)?)*?pr\s+(?:-\S+\s+(?:\S+\s+)?)*?(create|new|ready)\b/g;
const draftFlag = /(?:^|\s)(?:--draft|-d)(?=\s|$|["')])/;
const apiCall = /\bgh\s+api\b/;
const apiOpensOrReadies = /markPullRequestReadyForReview|createPullRequest/;
const apiPullsEndpoint = /\/pulls(?=["'\s?]|$)/;
const apiSendsFields = /\s(?:-f|-F|--field|--raw-field|--input)\b|\bPOST\b/;
const commandStart = /(?:^|[|;&(`\n])[ \t]*(?:(?:if|then|else|do|!|xargs)[ \t]+)*/.source;
const searchOptions = new RegExp(String.raw`(${commandStart}(?:[ef]?grep|rg))(?:[ \t]+-[\w=-]+)+`, 'g');
const fileTest = new RegExp(String.raw`(${commandStart}(?:test|\[\[?)(?:[ \t]+!)?)[ \t]+-[a-z](?=[ \t])`, 'g');
const projectCommand = new RegExp(String.raw`${commandStart}gh[ \t]+project\b[^|;&()<>\n\x60]*`, 'g');
const foregroundReviewWithFindings = /completed \(forked execution\)[\s\S]*```json/;
const reviewedAnotherBranch = /Could not read GitHub pull request/;

function withoutHeredocBodies(command) {
  return command.replaceAll(heredocBody, (whole, lineStart, before, _quote, _word, after) =>
    startsShell.test(before) ? whole : `${lineStart}${before}${after}`,
  );
}

function withoutOtherProgramsOptions(command) {
  return command
    .replaceAll(searchOptions, '$1')
    .replaceAll(fileTest, '$1')
    .replaceAll(projectCommand, (projectCall) => projectCall.replaceAll(/\s--field[\w-]*/g, ''));
}

function readTranscript(transcriptPath) {
  try {
    return readFileSync(transcriptPath, 'utf8').split('\n');
  } catch {
    return [];
  }
}

function messageContentOf(line) {
  return JSON.parse(line).message?.content;
}

function contentOf(line) {
  let content;
  try {
    content = messageContentOf(line);
  } catch {
    return [];
  }
  return Array.isArray(content) ? content : [];
}

function targetsOf(reviewArguments) {
  const words = reviewArguments.split(/\s+/);
  return words
    .filter((_word, index) => words[index - 1] !== '--max-findings')
    .map((word) => /^(?:#|https:\S*\/pull\/)?(\d+)$/.exec(word)?.[1])
    .filter(Boolean);
}

function hasFinishedReview(transcriptPath, pullRequest) {
  const lines = readTranscript(transcriptPath);
  const reviewIds = lines
    .filter((line) => line.includes('"code-review"'))
    .flatMap(contentOf)
    .filter(
      ({ type, name, input }) =>
        type === 'tool_use' &&
        name === 'Skill' &&
        input?.skill === 'code-review' &&
        targetsOf(input.args ?? '').includes(pullRequest),
    )
    .map(({ id }) => id);
  const finishedInTheForeground = (id) =>
    lines
      .filter((line) => line.includes(id))
      .flatMap(contentOf)
      .filter(({ type, tool_use_id, is_error }) => type === 'tool_result' && tool_use_id === id && !is_error)
      .map(({ content }) => JSON.stringify(content))
      .filter((result) => !reviewedAnotherBranch.test(result))
      .some((result) => result.includes('Launching skill') || foregroundReviewWithFindings.test(result));
  const finishedInBackground = (id) =>
    lines.some(
      (line) =>
        line.includes(`<tool-use-id>${id}</tool-use-id>`) &&
        line.includes('<status>completed</status>') &&
        !reviewedAnotherBranch.test(line),
    );
  return reviewIds.some((id) => finishedInTheForeground(id) || finishedInBackground(id));
}

function reasonToBlock(shellCommand, transcriptPath) {
  const command = withoutHeredocBodies(shellCommand).replaceAll('\\\n', ' ');
  if (apiCall.test(command)) {
    const doesOpenPullRequest =
      apiPullsEndpoint.test(command) &&
      apiSendsFields.test(withoutOtherProgramsOptions(command)) &&
      !/\bGET\b|draft=true/.test(command);
    if (doesOpenPullRequest || apiOpensOrReadies.test(command)) {
      return 'open a PR with `gh pr create --draft` and take it out of draft with `gh pr ready <number>`';
    }
  }
  const matches = [...command.matchAll(pullRequestCommand)];
  for (const [position, match] of matches.entries()) {
    const rest = command.slice(match.index + match[0].length, matches[position + 1]?.index);
    if (match[1] !== 'ready') {
      if (!draftFlag.test(rest)) {
        return 'a PR opens as a draft, so add `--draft`';
      }
      continue;
    }
    const readyArguments = rest.split(/[\n;|&)]/, 1)[0];
    if (/\s--undo\b/.test(readyArguments)) {
      continue;
    }
    const pullRequest = /(?:^|[\s#'"]|\/pull\/)(\d+)(?=['"\s]|$)/.exec(readyArguments)?.[1];
    if (!pullRequest) {
      return 'name the PR by its number';
    }
    if (!hasFinishedReview(transcriptPath, pullRequest)) {
      return `this session has no finished code-review run on #${pullRequest}`;
    }
  }
  return null;
}

let stdin = '';
for await (const chunk of process.stdin) {
  stdin += chunk;
}
const input = JSON.parse(stdin);
const reason = reasonToBlock(input.tool_input?.command ?? '', input.transcript_path ?? '');

if (reason) {
  process.stderr.write(
    [
      `Blocked: ${reason}.`,
      'A PR stays a draft until the `code-review` skill has finished on it, so the user never merges an unreviewed one.',
      'Run the skill with the PR number as its target, wait for its findings, fix them, then run `gh pr ready <number>`.',
      'This hook matches text. If the command only mentions these words, such as in a commit message, put that text in a file.',
    ].join('\n') + '\n',
  );
  process.exit(2);
}
