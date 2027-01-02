// Checks a PR description saved in a file, before it is published: CI's word limit, and what `gh pr ready` refuses
// in a body. Usage: pnpm pr:check <file> [PR number]
// With a PR number it asks GitHub who wrote the PR and when, and which reviewers it needs. Without one it counts the
// body as a new PR's, and can't tell whether the PR needs the Merge with care box or What the browser reviewer tried.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import process from 'node:process';
import {
  careBoxReason,
  hiddenTicketReason,
  triedSectionReason,
  unsettledReason,
} from '../../.claude/hooks/pr-body-rules.mjs';
import { blastRadius, reviewersOfPullRequest } from '../../.claude/hooks/pr-reviewers.mjs';
import { checkLength, wordLimit } from './check-pr-description.mjs';

const subject = 'this description';
const pullRequests = 'repos/{owner}/{repo}/pulls/';
const cautionAlert = /^> \[!CAUTION\]/m;

function newPullRequest(body) {
  return {
    pullRequest: { body, user: { login: '' }, created_at: new Date().toISOString() },
    isCareNeeded: cautionAlert.test(body),
    isBrowserNeeded: false,
  };
}

async function openPullRequest({ number, body }) {
  const details = execFileSync('gh', ['api', `${pullRequests}${number}`], { encoding: 'utf8', stdio: 'pipe' });
  const needed = await reviewersOfPullRequest({
    pullRequest: number,
    directory: process.cwd(),
    unpublishedBody: body,
  });
  return {
    pullRequest: { ...JSON.parse(details), body },
    isCareNeeded: needed.some(({ skill }) => skill === blastRadius.skill),
    isBrowserNeeded: needed.some(({ isReportedByCommand }) => isReportedByCommand),
  };
}

function refusals({ body, isCareNeeded, isBrowserNeeded }) {
  const description = { subject, body };
  const reasons = [unsettledReason(description), hiddenTicketReason(description)];
  if (isBrowserNeeded) {
    reasons.push(triedSectionReason(description));
  }
  if (isCareNeeded) {
    reasons.push(careBoxReason(description));
  }
  return reasons.filter(Boolean).flat();
}

async function main({ file, number }) {
  if (!existsSync(file)) {
    process.stderr.write(`No file at ${file}.\n`);
    process.exitCode = 1;
    return;
  }
  const body = readFileSync(file, 'utf8');
  const { pullRequest, ...needs } = number ? await openPullRequest({ number, body }) : newPullRequest(body);
  const { words, tooLongLines } = checkLength(pullRequest);
  process.stdout.write(`Words: ${words}. CI's limit is ${wordLimit}.\n`);
  const problems = [...tooLongLines, ...refusals({ body, ...needs })];
  if (!number) {
    process.stdout.write(
      'Not checked without a PR number: whether it needs the Merge with care box or What the browser reviewer tried.\n',
    );
  }
  if (problems.length === 0) {
    process.stdout.write('Passes.\n');
    return;
  }
  process.stderr.write(`${problems.join('\n')}\n`);
  process.exitCode = 1;
}

const [file, number, ...extra] = process.argv.slice(2);
if (!file || (number && !/^\d+$/.test(number)) || extra.length > 0) {
  process.stderr.write('Usage: pnpm pr:check <file> [PR number]\n');
  process.exitCode = 1;
} else {
  await main({ file, number });
}
