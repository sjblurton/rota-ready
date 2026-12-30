import { defineConfig, devices } from '@playwright/test';
import journeyConfig from './playwright.config';

export default defineConfig({
  ...journeyConfig,
  testMatch: '**/*.shots.ts',
  retries: 0,
  workers: 1,
  timeout: 120_000,
  reporter: 'list',
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
