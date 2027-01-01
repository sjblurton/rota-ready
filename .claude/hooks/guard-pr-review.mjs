// Stops Claude opening a PR that isn't a draft, or marking one ready before the reviewers that pr-reviewers.mjs names,
// its list of gaps, what the browser reviewer tried and, on a PR that needs care, its box saying why are done,
// or when app code changed after its code review, a test after its tests review or a page after its docs review.
// On a PR the browser reviewer goes on, the last code review must also end by saying that none of the ticket's
// acceptance criteria is not met, because nothing else says each one was checked.
// A later round, asked with `since commit <sha>`, reads only what came after it, so it counts only on top of a
// full run, and on a PR that needs care not at all.
// A browser review counts whatever changed after it, while the commit it saw is still on the PR.
// Claude Code runs it before each shell command (.claude/settings.json), so you don't run it yourself.
// It reads the command as JSON on stdin. Exit code 2 blocks the command and says why.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';
import { commitsSinceReview } from './changed-since-review.mjs';
import { blastRadius, reviewersOfPullRequest, titleOf } from './pr-reviewers.mjs';

// These patterns spot commands that open or ready a PR, read its description's gaps,
// and look for a finished review in the session's log.
const heredocBody = /(^|\n)([^\n]*)<<-?\s*(['"]?)(\w+)\3([^\n]*)\n[\s\S]*?\n\s*\4(?=\n|$)/g;
const startsShell = /\b(?:ba|z)?sh\b/;
const pullRequestCommand = /\bgh\s+(?:-\S+\s+(?:\S+\s+)?)*?pr\s+(?:-\S+\s+(?:\S+\s+)?)*?(create|new|ready)\b/g;
const draftFlag = /(?:^|\s)(?:--draft|-d)(?=\s|$|["')])/;
const apiCall = /\bgh\s+api\b/;
const apiOpensOrReadies = /markPullRequestReadyForReview|createPullRequest/;
const apiPullsEndpoint = /\/pulls(?=["'`\s?;|&<>)]|$)/;
const apiSendsFields = /\s(?:-[fF](?:\b|(?=["']?[\w[\]-]+=))|(?:--field|--raw-field|--input)\b)|(?:\b|-X)POST\b/;
const apiReadsOrOpensDraft = /(?:-X|--method)[ =]*["']?GET\b|(?:-[fF]|--field|--raw-field)[ =]*["']?draft=true\b/;
const pipedIntoShell = /\|\s*(?:ba|z)?sh\b/;
const listHeading = /^## (?:differences left|product gaps left|left undone or unchecked)\b/i;
const exactListHeading = /^## (?:differences left|product gaps left|left undone or unchecked)$/i;
const listTitle = 'Left undone or unchecked';
const oldListTitles = ['Differences left', 'Product gaps left'];
const attributionLine =
  /^(?:🤖 Generated with \[Claude Code\]\(https:\/\/claude\.com\/claude-code\)|https:\/\/claude\.ai\/code\/session_\w+)$/;
const settledBullet = /^- (?:#\d+|Leave): \S/;
const triedTitle = 'What the browser reviewer tried';
const triedHeading = new RegExp(String.raw`^## ${triedTitle}\s*$`, 'i');
// A description headed this way was written before the browser reviewer was asked for.
const olderDescription = /^## test it yourself\b/im;
const htmlComment = /<!--[\s\S]*?-->/g;
// The alert the description starts with, after any HTML comments, and the parts inside it.
const leadingComments = /^(?:\s*<!--[\s\S]*?-->)*\s*/;
const careBox = /^> \[!CAUTION\](?:\n>.*)*/;
const carePoint = (title) => ({ title, pattern: new RegExp(String.raw`^> - \*\*${title}:\*\*[ \t]+(?!<)\S`, 'm') });
const careParts = [
  { title: 'Merge with care', pattern: /^> \*\*Merge with care: (?!<).*\S\*\*[ \t]*$/m },
  carePoint('What could go wrong'),
  carePoint('How to undo it'),
  carePoint('Check after merging'),
];
const pullRequestEdit = /\bgh\s+(?:-\S+\s+(?:\S+\s+)?)*?pr\s+(?:-\S+\s+(?:\S+\s+)?)*?edit\b/;
const gitPush = /\bgit\s+(?:-\S+\s+(?:\S+\s+)?)*?push\b/;
const commandStart = /(?:^|[|;&(`\n])[ \t]*(?:(?:if|then|else|do|!|xargs)[ \t]+)*/.source;
const searchOptions = new RegExp(String.raw`(${commandStart}(?:[ef]?grep|rg))(?:[ \t]+-[\w=-]+)+`, 'g');
const fileTest = new RegExp(String.raw`(${commandStart}(?:test|\[\[?)(?:[ \t]+!)?)[ \t]+-[a-z](?=[ \t])`, 'g');
const projectCommand = new RegExp(String.raw`${commandStart}gh[ \t]+project\b[^|;&()<>\n\x60]*`, 'g');
// A finished review shows it: its JSON, `(none)`, a finding at a file and line, or a line about the criteria.
// Other words can be why it stopped.
const foregroundReviewFinished =
  /completed \(forked execution\)\.\s+Result:(?:\s+\(none\)|[\s\S]*(?:```json|[\w-]\.[a-z]+:\d+|Criteria of #\d+:))/;
const laterRound = /\bsince\s+(?:commit\s+)?`?([0-9a-f]{7,40})\b/i;
const reviewedAnotherBranch = /Could not read GitHub pull request/;
// GitHub's closing words, wherever they stand outside code and comments.
const closedTicket = /\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?):?[ \t]+#(\d+)/gi;
const partlyDoneTicket = /\bpart of:?[ \t]+#(\d+)/gi;
const codeOrComment =
  /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))|<!--[\s\S]*?-->|(`+)[^\n]*?\2/gm;

const codeReviewSkill = 'code-review';

const codeReview = {
  skill: codeReviewSkill,
  isForegroundReport: (result) => result.includes('Launching skill') || foregroundReviewFinished.test(result),
  isBackgroundReport: () => true,
};

function recogniserOf({ skill, report, isReportedByCommand }, pullRequest) {
  if (!report) {
    return codeReview;
  }
  if (isReportedByCommand) {
    return { skill, commandLine: new RegExp(`^${report} of #${pullRequest} at ([0-9a-f]{40}): finished$`, 'gm') };
  }
  const lastLine = new RegExp(String.raw`${report} of (?:#|https:\S*?/pull/)+${pullRequest}: finished`);
  const isReport = (result) => lastLine.test(result);
  return { skill, isForegroundReport: isReport, isBackgroundReport: isReport };
}

function withoutHeredocBodies(command) {
  return command.replaceAll(heredocBody, (whole, lineStart, before, _quote, _word, after) =>
    startsShell.test(before) || pipedIntoShell.test(after) ? whole : `${lineStart}${before}${after}`,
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

// Only the first number, because the findings a later round carries can name others.
function targetOf(reviewArguments) {
  const words = reviewArguments.split(/\s+/);
  return words
    .filter((_word, index) => words[index - 1] !== '--max-findings')
    .map((word) => /^(?:#|https:\S*\/pull\/)?(\d+)$/.exec(word)?.[1])
    .find(Boolean);
}

function textOf(content) {
  return Array.isArray(content) ? content.map(({ text }) => text).join('\n') : String(content);
}

function commitsPrintedAfter({ lines, id, commandLine }) {
  return lines
    .slice(lines.findIndex((line) => line.includes(id)) + 1)
    .flatMap(contentOf)
    .filter(({ type, is_error }) => type === 'tool_result' && !is_error)
    .flatMap(({ content }) => [...textOf(content).matchAll(commandLine)].map(([, commit]) => commit));
}

function reviewThatSaw({ lines, reviews, commandLine }) {
  if (reviews.length === 0) {
    return;
  }
  const seenCommits = commitsPrintedAfter({ lines, id: reviews[0].id, commandLine });
  if (seenCommits.length === 0) {
    return;
  }
  return { ...reviews.at(-1), seenCommits };
}

function fromLastFullRun(runs) {
  const full = runs.findLastIndex(({ since }) => !since);
  if (full === -1) {
    return;
  }
  return { runs: runs.slice(full) };
}

function lastFinishedReview({ transcriptPath, pullRequest }, recogniser) {
  const { skill, isForegroundReport, isBackgroundReport, commandLine } = recogniser;
  const lines = readTranscript(transcriptPath);
  const isThisReview = ({ type, name, input }) =>
    type === 'tool_use' && name === 'Skill' && input?.skill === skill && targetOf(input.args ?? '') === pullRequest;
  const reviews = lines
    .filter((line) => line.includes(`"${skill}"`))
    .flatMap((line) =>
      contentOf(line)
        .filter(isThisReview)
        .map(({ id, input }) => ({
          id,
          startedAt: JSON.parse(line).timestamp,
          since: laterRound.exec(input.args)?.[1],
        })),
    )
    .filter(({ startedAt }) => startedAt);
  if (commandLine) {
    return reviewThatSaw({ lines, reviews, commandLine });
  }
  const finishedInTheForeground = (id) =>
    lines
      .filter((line) => line.includes(id))
      .flatMap(contentOf)
      .filter(({ type, tool_use_id, is_error }) => type === 'tool_result' && tool_use_id === id && !is_error)
      .map(({ content }) => textOf(content))
      .filter((result) => !reviewedAnotherBranch.test(result))
      .some(isForegroundReport);
  const finishedInBackground = (id) =>
    lines
      .flatMap((line) => noticesOf(line, id))
      .some(
        (notice) =>
          notice.includes('<status>completed</status>') &&
          !reviewedAnotherBranch.test(notice) &&
          isBackgroundReport(notice),
      );
  return fromLastFullRun(reviews.filter(({ id }) => finishedInTheForeground(id) || finishedInBackground(id)));
}

// One line of the log can hold several runs' notices, so each is cut out from its own id to its own end.
function noticesOf(line, id) {
  return line
    .split(`<tool-use-id>${id}</tool-use-id>`)
    .slice(1)
    .map((after) => after.split('</task-notification>', 1)[0]);
}

function resultOf(notice) {
  const start = notice.indexOf('<result>');
  if (start === -1) {
    return [];
  }
  const end = notice.lastIndexOf('</result>');
  return [notice.slice(start, end === -1 ? undefined : end)];
}

// The last thing the review said, without the words it was asked in.
function reportOf({ lines, id }) {
  const resultsIn = (line) =>
    contentOf(line)
      .filter(({ type, tool_use_id }) => type === 'tool_result' && tool_use_id === id)
      .map(({ content }) => textOf(content));
  const reports = lines.flatMap((line) =>
    line.includes(id) ? [...noticesOf(line, id).flatMap(resultOf), ...resultsIn(line)] : [],
  );
  return reports.at(-1) ?? '';
}

function ticketsIn(text) {
  const ticketsNamed = (pattern) => [...text.matchAll(pattern)].map(([, ticket]) => ticket);
  const closed = ticketsNamed(closedTicket);
  return closed.length > 0 ? closed : ticketsNamed(partlyDoneTicket);
}

// `codeOrComment` only comes close to how GitHub reads Markdown, and can take out more than GitHub would.
// A body that names a ticket, with none left afterwards, is refused, so the check is never skipped in silence.
function isTicketHidden(body) {
  return ticketsIn(body).length > 0 && ticketsIn(body.replaceAll(codeOrComment, '')).length === 0;
}

function hiddenTicket(pullRequest) {
  return [
    `Blocked: the body of #${pullRequest} names a ticket only where it reads as code or a comment.`,
    'Put `Closes #<n>` or `Part of #<n>` on a line of its own outside code, above any code block,',
    'then run the command again.',
  ];
}

function isConfirmed(report, ticket) {
  const [, ...lines] = report.split(`Criteria of #${ticket}:`);
  return lines.at(-1)?.startsWith(' none not met') ?? false;
}

function reasonInCriteria({ pullRequest, body, reviews, transcriptPath }) {
  const codeReviewRun = reviews.find(({ skill }) => skill === codeReviewSkill);
  if (!codeReviewRun || reviews.every(({ isReportedByCommand }) => !isReportedByCommand)) {
    return null;
  }
  if (isTicketHidden(body)) {
    return hiddenTicket(pullRequest);
  }
  const report = reportOf({ lines: readTranscript(transcriptPath), id: codeReviewRun.finished.runs.at(-1).id });
  const unconfirmed = ticketsIn(body.replaceAll(codeOrComment, '')).filter((ticket) => !isConfirmed(report, ticket));
  if (unconfirmed.length === 0) {
    return null;
  }
  return [
    `Blocked: the last ${codeReviewSkill} of #${pullRequest} doesn't say that every acceptance criterion is met.`,
    ...unconfirmed.map((ticket) => `  \`Criteria of #${ticket}: none not met\``),
    'Run it again through the Skill tool, so that its report comes back as a result,',
    'asking for the list of criteria as the `go` skill words it (**Reviews and findings**).',
    'Fix a criterion that is not met first.',
  ];
}

function unsettledLines(body) {
  let isList = false;
  let hasBullet = false;
  return body.split('\n').filter((rawLine) => {
    const line = rawLine.trimEnd();
    if (line.startsWith('## ')) {
      isList = listHeading.test(line);
      hasBullet = false;
      return isList && !exactListHeading.test(line);
    }
    const isContinuation = hasBullet && /^\s/.test(line);
    if (!isList || !line || isContinuation || attributionLine.test(line)) {
      return false;
    }
    hasBullet = settledBullet.test(line);
    return !hasBullet && line !== 'None';
  });
}

function missingTitles(body) {
  const hasHeading = (title) => new RegExp(String.raw`^## ${title}\b`, 'im').test(body);
  if (hasHeading(listTitle)) {
    return [];
  }
  if (oldListTitles.some(hasHeading)) {
    return oldListTitles.filter((title) => !hasHeading(title));
  }
  return [listTitle];
}

function emptyListHeadings(body) {
  return body
    .split(/^(?=## )/m)
    .map((section) => section.split('\n').map((line) => line.trimEnd()))
    .filter(([heading]) => exactListHeading.test(heading))
    .filter(([, ...lines]) => lines.every((line) => !line || attributionLine.test(line)))
    .map(([heading]) => heading);
}

function missingCareParts(body) {
  const text = body.replaceAll('\r\n', '\n').replace(leadingComments, '');
  const [box = ''] = careBox.exec(text) ?? [];
  return careParts.filter(({ pattern }) => !pattern.test(box)).map(({ title }) => title);
}

function viewPullRequest(pullRequest, directory, fields) {
  return spawnSync('gh', ['pr', 'view', pullRequest, ...fields], { cwd: directory, encoding: 'utf8', timeout: 30_000 });
}

function needsReviewers(pullRequest, missing) {
  return [
    `Blocked: this session has no finished run of these reviewers on #${pullRequest}:`,
    ...missing.map((reviewer) => `  ${titleOf(reviewer)}: the \`${reviewer.skill}\` skill`),
    `Run each with ${pullRequest} as its argument, wait for its report, deal with its findings,`,
    `then run \`gh pr ready ${pullRequest}\` again.`,
  ];
}

async function reviewsOf({ pullRequest, transcriptPath, directory }) {
  let needed;
  try {
    needed = await reviewersOfPullRequest({ pullRequest, directory });
  } catch (error) {
    return {
      message: [
        `Blocked: could not list the files of #${pullRequest} to pick its reviewers.`,
        error.message,
        `Make that work, then run \`gh pr ready ${pullRequest}\` again.`,
      ],
    };
  }
  const reviews = needed
    .filter(({ skill }) => skill)
    .map((reviewer) => ({
      ...reviewer,
      finished: lastFinishedReview({ transcriptPath, pullRequest }, recogniserOf(reviewer, pullRequest)),
    }));
  const missing = reviews.filter(({ finished }) => !finished);
  if (missing.length > 0) {
    return { message: needsReviewers(pullRequest, missing) };
  }
  return { reviews };
}

const rereadThings = {
  'code-review': 'app code',
  'tests-review': 'tests',
  'docs-review': 'pages',
  'blast-radius-review': 'app code',
};

function isUpToDate({ droppedCommit, foreignCommit, commits }) {
  return !droppedCommit && !foreignCommit && commits.length === 0;
}

function changesSinceRuns({ seenCommits, ...review }) {
  const perRun = seenCommits.map((seenCommit) => commitsSinceReview({ ...review, runs: [{ seenCommit }] }));
  // A run of a commit since dropped can post last, so any run that still stands counts.
  return perRun.find(isUpToDate) ?? perRun.at(-1);
}

function changesSinceReview({ finished, isCareNeeded, ...review }) {
  const { runs, seenCommits } = finished;
  if (seenCommits) {
    return changesSinceRuns({ seenCommits, ...review });
  }
  return commitsSinceReview({ ...review, runs: isCareNeeded ? runs.slice(0, 1) : runs });
}

function nextRound({ pullRequest, isCareNeeded, reviewedUpTo }) {
  if (isCareNeeded) {
    return `This PR needs care, so the run is a full one: ${pullRequest}, without \`since\`.`;
  }
  return `A later round reads on from there: ${pullRequest} since commit ${reviewedUpTo.slice(0, 9)}`;
}

function reasonInCommits({ pullRequest, directory, skill, rereads, finished, isCareNeeded }) {
  let changes;
  try {
    changes = changesSinceReview({ finished, isCareNeeded, pullRequest, directory, rereads });
  } catch (error) {
    return [
      `Blocked: could not check what changed in #${pullRequest} after its ${skill}.`,
      error.message,
      `Make that work, then run \`gh pr ready ${pullRequest}\` again.`,
    ];
  }
  const { droppedCommit, foreignCommit, commits, reviewedUpTo } = changes;
  const reviewAgain = [
    `Run the \`${skill}\` skill with ${pullRequest} as its target again, wait for its findings,`,
    `then run \`gh pr ready ${pullRequest}\`.`,
  ];
  if (foreignCommit) {
    return [
      `Blocked: the last ${skill} of #${pullRequest} saw ${foreignCommit}, which is not one of its commits.`,
      ...reviewAgain,
    ];
  }
  if (droppedCommit) {
    return [
      `Blocked: #${pullRequest} was rewritten after its last ${skill} began: ${droppedCommit} is no longer on it.`,
      ...reviewAgain,
    ];
  }
  if (commits.length === 0) {
    return [];
  }
  return [
    `Blocked: ${rereadThings[skill]} in #${pullRequest} changed after its last ${skill} began, in:`,
    ...commits.map((commit) => `  ${commit}`),
    ...reviewAgain,
    ...(finished.runs ? [nextRound({ pullRequest, isCareNeeded, reviewedUpTo })] : []),
  ];
}

function reasonsInCommits({ pullRequest, directory, reviews, isCareNeeded }) {
  const reasons = reviews
    .filter(({ rereads }) => rereads)
    .flatMap((review) => reasonInCommits({ pullRequest, directory, isCareNeeded, ...review }));
  if (reasons.length === 0) {
    return null;
  }
  return reasons;
}

function needsCareBox(pullRequest, missing) {
  return [
    `Blocked: #${pullRequest} needs care, and the box its description must start with is missing:`,
    ...missing.map((title) => `  **${title}:**`),
    'The format is in the `rota-pr` skill, **Merge with care**. Edit the PR body, then run the command again.',
  ];
}

function reasonInCareBox({ pullRequest, body, isCareNeeded }) {
  if (!isCareNeeded) {
    return null;
  }
  const missing = missingCareParts(body);
  if (missing.length === 0) {
    return null;
  }
  return needsCareBox(pullRequest, missing);
}

function reasonInTriedSection({ pullRequest, body, isBrowserNeeded }) {
  if (!isBrowserNeeded || olderDescription.test(body)) {
    return null;
  }
  const sections = body.replaceAll(htmlComment, '').split(/^(?=## )/m);
  const [, ...lines] =
    sections.map((section) => section.split('\n')).find(([heading]) => triedHeading.test(heading)) ?? [];
  if (lines.some((line) => line.trim() && !attributionLine.test(line.trim()))) {
    return null;
  }
  return [
    `Blocked: #${pullRequest} had a browser review, and \`## ${triedTitle}\` is missing or empty.`,
    'The format is in the `rota-pr` skill, **What the browser reviewer tried**. Edit the PR body, then run the command again.',
  ];
}

function reasonInBody({ pullRequest, directory, isCareNeeded, isBrowserNeeded, reviews, transcriptPath }) {
  const { status, stdout, stderr, error } = viewPullRequest(pullRequest, directory, ['--json', 'body', '-q', '.body']);
  if (status !== 0) {
    return [
      `Blocked: could not read the body of #${pullRequest} to check its gaps and differences.`,
      (error?.message ?? stderr).trim(),
      `Make \`gh pr view ${pullRequest} --json body\` work, then run \`gh pr ready ${pullRequest}\` again.`,
    ];
  }
  const unsettled = [
    ...missingTitles(stdout).map(
      (title) => `No \`## ${title}\` heading. Add it, with \`None\` under it if there is nothing to list.`,
    ),
    ...emptyListHeadings(stdout).map(
      (heading) => `Nothing under \`${heading}\`. Write \`None\` if there is nothing to list.`,
    ),
    ...unsettledLines(stdout),
  ];
  if (unsettled.length === 0) {
    return (
      reasonInCriteria({ pullRequest, body: stdout, reviews, transcriptPath }) ??
      reasonInTriedSection({ pullRequest, body: stdout, isBrowserNeeded }) ??
      reasonInCareBox({ pullRequest, body: stdout, isCareNeeded })
    );
  }
  return [
    `Blocked: #${pullRequest} has unsettled gaps or differences:`,
    ...unsettled.map((entry) => `  ${entry}`),
    `Under \`## ${listTitle}\`, write \`None\`, or bullets that start \`- #123:\` or \`- Leave:\`.`,
    'The same holds under the older `## Differences left` and `## Product gaps left`.',
    'Only an indented line may carry on a bullet. The format is in the `rota-pr` skill, **Left undone or unchecked**.',
    'Edit the PR body, then run the command again.',
  ];
}

function needsReview(reason) {
  return [
    `Blocked: ${reason}.`,
    'A PR stays a draft until the reviewers for its changed files have finished, so the user never merges an unreviewed one.',
    'Run `node .claude/hooks/pr-reviewers.mjs <number>`, run the skills it names, then run `gh pr ready <number>`.',
    'This hook matches text. If the command only mentions these words, such as in a commit message, put that text in a file.',
  ];
}

async function messageToBlock({ shellCommand, transcriptPath, directory }) {
  const command = withoutHeredocBodies(shellCommand).replaceAll('\\\n', ' ');
  if (apiCall.test(command)) {
    const doesOpenPullRequest =
      apiPullsEndpoint.test(command) &&
      apiSendsFields.test(withoutOtherProgramsOptions(command)) &&
      !apiReadsOrOpensDraft.test(command);
    if (doesOpenPullRequest || apiOpensOrReadies.test(command)) {
      return needsReview('open a PR with `gh pr create --draft` and take it out of draft with `gh pr ready <number>`');
    }
  }
  const matches = [...command.matchAll(pullRequestCommand)];
  for (const [position, match] of matches.entries()) {
    const rest = command.slice(match.index + match[0].length, matches[position + 1]?.index);
    if (match[1] !== 'ready') {
      if (!draftFlag.test(rest)) {
        return needsReview('a PR opens as a draft, so add `--draft`');
      }
      continue;
    }
    const readyArguments = rest.split(/[\n;|&)]/, 1)[0];
    if (/\s--undo\b/.test(readyArguments)) {
      continue;
    }
    const pullRequest = /(?:^|[\s#'"]|\/pull\/)(\d+)(?=['"\s]|$)/.exec(readyArguments)?.[1];
    if (!pullRequest) {
      return needsReview('name the PR by its number');
    }
    const { message: missingReview, reviews } = await reviewsOf({ pullRequest, transcriptPath, directory });
    if (missingReview) {
      return missingReview;
    }
    if (gitPush.test(command)) {
      return [
        'Blocked: run `git push` and `gh pr ready` as separate commands.',
        'The pushed commits are checked before the command runs, so a push in the same command goes unchecked.',
      ];
    }
    if (pullRequestEdit.test(command)) {
      return [
        'Blocked: run `gh pr edit` and `gh pr ready` as separate commands.',
        'The PR body is checked before the command runs, so an edit in the same command goes unchecked.',
      ];
    }
    const isCareNeeded = reviews.some(({ skill }) => skill === blastRadius.skill);
    const isBrowserNeeded = reviews.some(({ isReportedByCommand }) => isReportedByCommand);
    const message =
      reasonInBody({ pullRequest, directory, isCareNeeded, isBrowserNeeded, reviews, transcriptPath }) ??
      reasonsInCommits({ pullRequest, directory, reviews, isCareNeeded });
    if (message) {
      return message;
    }
  }
  return null;
}

let stdin = '';
for await (const chunk of process.stdin) {
  stdin += chunk;
}
const input = JSON.parse(stdin);
const message = await messageToBlock({
  shellCommand: input.tool_input?.command ?? '',
  transcriptPath: input.transcript_path ?? '',
  directory: input.cwd,
});

if (message) {
  process.stderr.write(message.join('\n') + '\n');
  process.exit(2);
}
