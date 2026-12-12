import { defineConfig, devices } from '@playwright/test';
import journeyConfig, { stackServers } from './playwright.config';

process.env.FIXED_NOW = '2026-11-18T10:00:00.000Z';

export default defineConfig({
  ...journeyConfig,
  testMatch: '**/*.screens.ts',
  snapshotPathTemplate: '{testDir}/__screens__/{arg}{ext}',
  updateSnapshots: 'none',
  retries: 0,
  failOnFlakyTests: false,
  workers: 1,
  timeout: 120_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', scale: 'css', threshold: 0.2, maxDiffPixels: 20 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], colorScheme: 'light', locale: 'en-GB', timezoneId: 'Europe/London' },
    },
  ],
  webServer: stackServers('pnpm --filter @rota-ready/api start:fixed-clock'),
});
