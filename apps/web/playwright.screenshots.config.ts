import { defineConfig, devices } from '@playwright/test';
import journeyConfig from './playwright.config';

if (!Array.isArray(journeyConfig.webServer)) {
  throw new TypeError('playwright.config.ts must list its web servers as an array');
}

const SEEDED_OPERATOR_EMAIL = 'dev@seeded.com';

const servers = journeyConfig.webServer.map((server) =>
  server.env?.OPERATOR_EMAILS === undefined
    ? server
    : { ...server, env: { ...server.env, OPERATOR_EMAILS: SEEDED_OPERATOR_EMAIL } },
);

export default defineConfig({
  ...journeyConfig,
  webServer: servers,
  testMatch: '**/*.shots.ts',
  retries: 0,
  workers: 1,
  timeout: 120_000,
  reporter: 'list',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
