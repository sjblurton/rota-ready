import process from 'node:process';
import { defineConfig, devices } from '@playwright/test';
import { operatorEmails, readBrief } from './e2e/browser-review/brief.ts';
import journeyConfig from './playwright.config';

if (!Array.isArray(journeyConfig.webServer)) {
  throw new TypeError('playwright.config.ts must list its web servers as an array');
}

const briefFile = process.env.BROWSER_REVIEW_BRIEF;
const seed = briefFile ? readBrief(briefFile).seed : undefined;

const servers = journeyConfig.webServer.map((server) =>
  server.env?.OPERATOR_EMAILS === undefined
    ? server
    : { ...server, env: { ...server.env, OPERATOR_EMAILS: operatorEmails(seed) } },
);

export default defineConfig({
  ...journeyConfig,
  webServer: servers,
  testMatch: '**/*.review.ts',
  retries: 0,
  workers: 1,
  timeout: 30 * 60_000,
  reporter: 'list',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
