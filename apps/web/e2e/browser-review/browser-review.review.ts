import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { required } from '../required';
import { briefMessage, readBrief } from './brief.ts';
import { recordFinishedRun, unreportedInFolder } from './finished-run.ts';
import { noFindings, reportMarkdown } from './report.ts';
import { converse, toolsRefusal, reviewerArguments, reviewerEnvironment, toolConfig } from './reviewer-run.ts';

const INSTRUCTIONS = new URL('../../../../.claude/skills/browser-review/reviewer.md', import.meta.url);

const LONGEST_REVIEW_MS = 45 * 60_000;

test('the browser reviewer looks at the screens in its brief', async ({ baseURL }) => {
  const briefFile = required(process.env.BROWSER_REVIEW_BRIEF, 'Run this with pnpm browser-review');
  const outFolder = required(process.env.BROWSER_REVIEW_OUT, 'Run this with pnpm browser-review');
  const brief = readBrief(briefFile);
  mkdirSync(outFolder, { recursive: true });
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  writeFileSync(path.join(outFolder, 'report.md'), reportMarkdown(brief, noFindings()));
  const seedArguments = [brief.seed].filter((ticket) => ticket !== undefined);
  execFileSync('pnpm', ['--filter', '@rota-ready/api', 'db:seed', ...seedArguments], { stdio: 'inherit' });

  const folder = mkdtempSync(path.join(tmpdir(), 'browser-review-'));
  const toolConfigFile = path.join(folder, 'tools.json');
  const config = toolConfig({ appUrl: required(baseURL, 'No baseURL'), briefFile, outFolder });
  writeFileSync(toolConfigFile, JSON.stringify(config));
  const unreported = await recordFinishedRun({
    outFolder,
    commit,
    review: () =>
      runReviewer({
        message: briefMessage(brief),
        folder,
        toolConfigFile,
        transcript: path.join(outFolder, 'transcript.jsonl'),
        unreported: () => unreportedInFolder(outFolder),
      }).finally(() => {
        rmSync(folder, { recursive: true, force: true });
      }),
  });

  expect(unreported, 'The reviewer never reported on these').toEqual([]);
});

type RunReviewerArguments = {
  message: string;
  folder: string;
  toolConfigFile: string;
  transcript: string;
  unreported: () => string[];
};

function runReviewer({ message, folder, toolConfigFile, transcript, unreported }: RunReviewerArguments) {
  const reviewer = spawn(
    'claude',
    reviewerArguments({ instructions: readFileSync(INSTRUCTIONS, 'utf8'), toolConfigFile }),
    {
      cwd: folder,
      env: reviewerEnvironment(process.env),
      stdio: ['pipe', 'pipe', 'inherit'],
      timeout: LONGEST_REVIEW_MS,
    },
  );
  const heard = converse({ brief: message, input: reviewer.stdin, unreported });
  return new Promise<void>((resolve, reject) => {
    reviewer.on('error', reject);
    createInterface({ input: reviewer.stdout }).on('line', (line) => {
      appendFileSync(transcript, `${line}\n`);
      const refusal = toolsRefusal(line);
      if (!refusal) {
        heard(line);
        return;
      }
      reviewer.kill();
      reject(new Error(refusal));
    });
    reviewer.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`The reviewer ended with exit code ${String(code)}`));
        return;
      }
      resolve();
    });
  });
}
