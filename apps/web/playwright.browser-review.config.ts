import process from 'node:process';
import { defineConfig, devices } from '@playwright/test';
import { readBrief } from './e2e/browser-review/brief.ts';
import { reviewServers } from './e2e/browser-review/review-servers.ts';
import journeyConfig from './playwright.config';

if (!Array.isArray(journeyConfig.webServer)) {
  throw new TypeError('playwright.config.ts must list its web servers as an array');
}

const briefFile = process.env.BROWSER_REVIEW_BRIEF;
const seed = briefFile ? readBrief(briefFile).seed : undefined;

export default defineConfig({
  ...journeyConfig,
  webServer: reviewServers(journeyConfig.webServer, seed),
  testMatch: '**/*.review.ts',
  retries: 0,
  workers: 1,
  timeout: 50 * 60_000,
  reporter: 'list',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
