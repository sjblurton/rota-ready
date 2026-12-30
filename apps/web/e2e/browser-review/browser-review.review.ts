import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { expect, test } from '@playwright/test';
import { required } from '../required';
import { briefMessage, readBrief } from './brief.ts';
import { noFindings, reportMarkdown, unreportedIn } from './report.ts';
import { hasOnlyAppTools, reviewerArguments, reviewerEnvironment, toolConfig } from './reviewer-run.ts';

const INSTRUCTIONS = new URL('../../../../.claude/skills/browser-review/reviewer.md', import.meta.url);

const LONGEST_REVIEW_MS = 25 * 60_000;

test('the browser reviewer looks at the screens in its brief', async ({ baseURL }) => {
  const briefFile = required(process.env.BROWSER_REVIEW_BRIEF, 'Run this with pnpm browser-review');
  const outFolder = required(process.env.BROWSER_REVIEW_OUT, 'Run this with pnpm browser-review');
  const brief = readBrief(briefFile);
  mkdirSync(outFolder, { recursive: true });
  writeFileSync(path.join(outFolder, 'report.md'), reportMarkdown(brief, noFindings()));
  const seedArguments = [brief.seed].filter((ticket) => ticket !== undefined);
  execFileSync('pnpm', ['--filter', '@rota-ready/api', 'db:seed', ...seedArguments], { stdio: 'inherit' });

  const folder = mkdtempSync(path.join(tmpdir(), 'browser-review-'));
  const toolConfigFile = path.join(folder, 'tools.json');
  const config = toolConfig({ appUrl: required(baseURL, 'No baseURL'), briefFile, outFolder });
  writeFileSync(toolConfigFile, JSON.stringify(config));
  try {
    await runReviewer({
      message: briefMessage(brief),
      folder,
      toolConfigFile,
      transcript: path.join(outFolder, 'transcript.jsonl'),
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }

  const report = readFileSync(path.join(outFolder, 'report.md'), 'utf8');
  expect(unreportedIn(report), 'The reviewer never reported on these').toEqual([]);
});

type RunReviewerArguments = { message: string; folder: string; toolConfigFile: string; transcript: string };

function refusedTools(line: string) {
  const event = JSON.parse(line) as { type: string; subtype?: string; tools: string[] };
  const isStartLine = event.type === 'system' && event.subtype === 'init';
  return isStartLine && !hasOnlyAppTools(event) ? event.tools : null;
}

function runReviewer({ message, folder, toolConfigFile, transcript }: RunReviewerArguments) {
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
  reviewer.stdin.end(message);
  return new Promise<void>((resolve, reject) => {
    reviewer.on('error', reject);
    createInterface({ input: reviewer.stdout }).on('line', (line) => {
      appendFileSync(transcript, `${line}\n`);
      const refused = refusedTools(line);
      if (!refused) {
        return;
      }
      reviewer.kill();
      reject(new Error(`The reviewer must have the app's tools and no others. It had: ${refused.join(', ')}`));
    });
    reviewer.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`The reviewer ended with exit code ${String(code)}`)),
    );
  });
}
