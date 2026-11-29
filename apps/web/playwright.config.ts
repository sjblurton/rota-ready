import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const isolated = process.env.E2E_ISOLATED === 'true';
const apiPort = isolated ? 3200 : 3000;
const webPort = isolated ? 5273 : 5173;
const anthropicStubPort = isolated ? 3201 : 3001;
const reuseExistingServer = !process.env.CI && !isolated;

function e2eDatabaseEnv() {
  const devDatabaseUrl = process.env.DATABASE_URL;
  if (!devDatabaseUrl) throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  const e2eDatabaseUrl = new URL(devDatabaseUrl);
  e2eDatabaseUrl.pathname = '/rota_ready_e2e';
  return { DATABASE_URL: e2eDatabaseUrl.href, E2E_ADMIN_DATABASE_URL: devDatabaseUrl };
}

const apiAndJourneyDatabaseEnv = reuseExistingServer ? {} : e2eDatabaseEnv();
Object.assign(process.env, apiAndJourneyDatabaseEnv);

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  ...(process.env.CI ? { workers: 4 } : {}),
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node e2e/anthropic-stub.ts',
      url: `http://localhost:${anthropicStubPort}/health`,
      env: { ANTHROPIC_STUB_PORT: String(anthropicStubPort) },
      reuseExistingServer,
    },
    {
      command: reuseExistingServer
        ? 'pnpm --filter @rota-ready/api dev'
        : 'node e2e/create-e2e-database.ts && pnpm --filter @rota-ready/api dev',
      url: `http://localhost:${apiPort}/api/health`,
      env: {
        PORT: String(apiPort),
        WEB_URL: `http://localhost:${webPort}`,
        ANTHROPIC_API_KEY: 'stub-key',
        ANTHROPIC_BASE_URL: `http://localhost:${anthropicStubPort}`,
      },
      reuseExistingServer,
    },
    {
      command: `pnpm --filter @rota-ready/web exec vite --port ${webPort} --strictPort`,
      url: `http://localhost:${webPort}`,
      env: { API_PROXY_TARGET: `http://localhost:${apiPort}` },
      reuseExistingServer,
    },
  ],
});
