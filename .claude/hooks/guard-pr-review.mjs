import { readFileSync } from 'node:fs';
import process from 'node:process';

const heredocBody = /(^|\n)([^\n]*)<<-?\s*(['"]?)(\w+)\3([^\n]*)\n[\s\S]*?\n\s*\4(?=\n|$)/g;
const startsShell = /\b(?:ba|z)?sh\b/;
const pipesIntoShell = /\|\s*(?:ba|z)?sh\b/;
const pullRequestCommand = /\bgh\s+(?:-\S+\s+(?:\S+\s+)?)*?pr\s+(?:-\S+\s+(?:\S+\s+)?)*?(create|new|ready)\b/g;
const draftFlag = /(?:^|\s)(?:--draft|-d)(?=\s|$|["')])/;
const apiCall = /\bgh\s+api\b/;
const apiOpensOrReadies = /markPullRequestReadyForReview|createPullRequest/;
const apiPullsEndpoint = /\/pulls(?=["'`\s?;|&)]|$)/;
const apiSendsFields = /\s(?:-f|-F|--field|--raw-field|--input)\b|\bPOST\b/;
const takesArgumentsFromElsewhere = /(?:^|\s)"?[$`]|\bxargs\b/;
const literalApiAddress = /^["']?(?:graphql["']?$|\/?(?:repos|orgs|users?|gists|search)\/(?:\S*\/)?[^\s/$]+$)/;
const wordsBeforeACommand =
  /(?:(?:time|if|then|elif|else|while|until|do|!|\{|[A-Za-z_]\w*=(?:[^\s'"]*|'[^']*'|"[^"]*"))\s+)*/;
const runsApiCall = new RegExp(String.raw`^\s*${wordsBeforeACommand.source}gh\s+api\b`);
const runsVariable = new RegExp(String.raw`^\s*${wordsBeforeACommand.source}"?[$\u0060]`);
const definesACommand = /=\((?!\$\()|[\w-]+\s*\(\)|\b(?:function|alias|eval)\s/;
const foregroundReviewWithFindings = /completed \(forked execution\)[\s\S]*```json/;
const reviewedAnotherBranch = /Could not read GitHub pull request/;

function withoutHeredocBodies(command) {
  return command.replaceAll(heredocBody, (whole, lineStart, before, _quote, _word, after) =>
    startsShell.test(before) || pipesIntoShell.test(after) ? whole : `${lineStart}${before}${after}`,
  );
}

function shellCommandsIn(script) {
  const commands = [];
  const frames = [{ closer: null, quote: null, start: 0, own: '' }];
  const unreadable = [{ own: script, full: script }];
  let index = 0;

  const take = (length) => {
    frames.at(-1).own += script.slice(index, index + length);
    index += length;
    return true;
  };
  const open = (closer, length) => {
    take(length);
    frames.push({ closer, quote: null, start: index, own: '' });
    return true;
  };
  const finishCommand = (separatorLength) => {
    const frame = frames.at(-1);
    commands.push({ own: frame.own, full: script.slice(frame.start, index) });
    index += separatorLength;
    Object.assign(frame, { start: index, own: '' });
    return true;
  };
  const close = () => {
    finishCommand(0);
    frames.pop();
    return take(1);
  };
  const readNext = () => {
    const frame = frames.at(-1);
    const rest = script.slice(index);
    const character = rest[0];
    const quoted = frame.quote;

    if (character === '\\' && quoted !== "'") {
      return take(2);
    }
    if (quoted === "'" || quoted === "$'") {
      frame.quote = character === "'" ? null : quoted;
      return take(1);
    }
    if (rest.startsWith('$(')) {
      return open(')', 2);
    }
    if (character === '`') {
      return !quoted && frame.closer === '`' ? close() : open('`', 1);
    }
    if (quoted === '"') {
      frame.quote = character === '"' ? null : quoted;
      return take(1);
    }
    if (rest.startsWith("$'")) {
      frame.quote = "$'";
      return take(2);
    }
    if (character === "'" || character === '"') {
      frame.quote = character;
      return take(1);
    }
    if (character === '#' && /(?:^|[\s;|&(])$/.test(script.slice(0, index))) {
      return take(/^[^\n]*/.exec(rest)[0].length);
    }
    if (character === '(') {
      return open(')', 1);
    }
    if (character === ')') {
      return frame.closer === ')' && close();
    }
    if (rest.startsWith('&&')) {
      return finishCommand(2);
    }
    if (character === ';' || character === '\n' || (character === '|' && script[index - 1] !== '>')) {
      return finishCommand(1);
    }
    return take(/^\$\{[^{}]*\}/.exec(rest)?.[0].length ?? 1);
  };

  while (index < script.length) {
    if (!readNext()) {
      return unreadable;
    }
  }
  if (frames.length > 1 || frames[0].quote) {
    return unreadable;
  }
  finishCommand(0);
  return commands;
}

function holdsAllItsArguments(command) {
  return (
    !takesArgumentsFromElsewhere.test(command) && command.split(/\s+/).some((word) => literalApiAddress.test(word))
  );
}

function textsThatCouldOpenAPullRequest(script) {
  const commands = shellCommandsIn(script);
  const apiCommands = commands.filter(({ own }) => apiCall.test(own));
  const isPlainlyRun =
    apiCommands.length > 0 &&
    !definesACommand.test(script) &&
    commands.every(({ own }) => !runsVariable.test(own)) &&
    apiCommands.every(({ own, full }) => runsApiCall.test(own) && holdsAllItsArguments(full));
  return isPlainlyRun ? apiCommands.map(({ full }) => full) : [script];
}

function opensPullRequestThroughTheApi(script) {
  return textsThatCouldOpenAPullRequest(script).some(
    (text) => apiPullsEndpoint.test(text) && apiSendsFields.test(text) && !/\bGET\b|draft=true/.test(text),
  );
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
  if (apiCall.test(command) && (apiOpensOrReadies.test(command) || opensPullRequestThroughTheApi(command))) {
    return 'open a PR with `gh pr create --draft` and take it out of draft with `gh pr ready <number>`';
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
