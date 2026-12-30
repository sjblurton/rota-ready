import { defineConfig, devices } from '@playwright/test';
import journeyConfig from './playwright.config';

export default defineConfig({
  ...journeyConfig,
  testMatch: '**/*.review.ts',
  retries: 0,
  workers: 1,
  timeout: 30 * 60_000,
  reporter: 'list',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
