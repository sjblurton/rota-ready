import { existsSync } from 'node:fs';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { defineConfig, devices } from '@playwright/test';
import { newRunDatabaseName } from './e2e/run-database';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const isolated = process.env.E2E_ISOLATED === 'true';
const againstBuilds = process.env.E2E_BUILDS === 'true';
const reuseExistingServer = !process.env.CI && !isolated;

function listenOnFreePort() {
  return new Promise<Server>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, () => resolve(server));
  });
}

async function pickFreePorts() {
  const servers = await Promise.all(Array.from({ length: 5 }, () => listenOnFreePort()));
  const [api, web, anthropicStub, govUkStub, apiSleepsWeb] = servers.map((server) =>
    String((server.address() as AddressInfo).port),
  );
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  return {
    E2E_API_PORT: api,
    E2E_WEB_PORT: web,
    E2E_ANTHROPIC_STUB_PORT: anthropicStub,
    E2E_GOV_UK_STUB_PORT: govUkStub,
    E2E_API_SLEEPS_WEB_PORT: apiSleepsWeb,
  };
}

function runDatabaseEnv() {
  const devDatabaseUrl = process.env.DATABASE_URL;
  if (!devDatabaseUrl) throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  const runDatabaseUrl = new URL(devDatabaseUrl);
  runDatabaseUrl.pathname = `/${newRunDatabaseName(Math.floor(Date.now() / 1000))}`;
  return { DATABASE_URL: runDatabaseUrl.href, E2E_ADMIN_DATABASE_URL: devDatabaseUrl };
}

const isWorkerInheritingRunnerEnv = process.env.E2E_RUN_CONFIGURED === 'true';
if (!isWorkerInheritingRunnerEnv) {
  Object.assign(process.env, isolated ? await pickFreePorts() : {});
  Object.assign(process.env, reuseExistingServer ? {} : runDatabaseEnv());
  process.env.E2E_RUN_CONFIGURED = 'true';
}

const apiPort = isolated ? Number(process.env.E2E_API_PORT) : 3000;
const webPort = isolated ? Number(process.env.E2E_WEB_PORT) : 5173;
const anthropicStubPort = isolated ? Number(process.env.E2E_ANTHROPIC_STUB_PORT) : 3001;
const govUkStubPort = isolated ? Number(process.env.E2E_GOV_UK_STUB_PORT) : 3002;
const apiSleepsWebPort = isolated ? Number(process.env.E2E_API_SLEEPS_WEB_PORT) : 5175;
process.env.E2E_API_SLEEPS_WEB_URL = `http://localhost:${apiSleepsWebPort}`;

const apiCommand = againstBuilds
  ? 'pnpm --filter @rota-ready/api start'
  : 'pnpm --filter @rota-ready/api dev';
const webCommand = againstBuilds ? 'vite preview' : 'vite';
const apiSleepsWebCommand = againstBuilds
  ? `pnpm --filter @rota-ready/web exec vite build --outDir dist-api-sleeps && pnpm --filter @rota-ready/web exec vite preview --outDir dist-api-sleeps --port ${apiSleepsWebPort} --strictPort`
  : `pnpm --filter @rota-ready/web exec vite --port ${apiSleepsWebPort} --strictPort`;

const apiSleepsWebServer = {
  command: apiSleepsWebCommand,
  url: `http://localhost:${apiSleepsWebPort}`,
  env: { API_PROXY_TARGET: `http://localhost:${apiPort}`, VITE_API_SLEEPS: 'true' },
  reuseExistingServer,
  timeout: 180_000,
};

export function stackServers(apiCommand: string) {
  return [
    {
      command: 'node e2e/anthropic-stub.ts',
      url: `http://localhost:${anthropicStubPort}/health`,
      env: { ANTHROPIC_STUB_PORT: String(anthropicStubPort) },
      reuseExistingServer,
    },
    {
      command: 'node e2e/gov-uk-stub.ts',
      url: `http://localhost:${govUkStubPort}/health`,
      env: { GOV_UK_STUB_PORT: String(govUkStubPort) },
      reuseExistingServer,
    },
    {
      command: reuseExistingServer ? apiCommand : `node e2e/run-database.ts && ${apiCommand}`,
      url: `http://localhost:${apiPort}/api/health`,
      env: {
        PORT: String(apiPort),
        WEB_URL: `http://localhost:${webPort}`,
        ANTHROPIC_API_KEY: 'stub-key',
        ANTHROPIC_BASE_URL: `http://localhost:${anthropicStubPort}`,
        BANK_HOLIDAYS_URL: `http://localhost:${govUkStubPort}/bank-holidays.json`,
      },
      reuseExistingServer,
    },
    {
      command: `pnpm --filter @rota-ready/web exec ${webCommand} --port ${webPort} --strictPort`,
      url: `http://localhost:${webPort}`,
      env: { API_PROXY_TARGET: `http://localhost:${apiPort}` },
      reuseExistingServer,
    },
  ];
}

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  ...(reuseExistingServer ? {} : { globalTeardown: './e2e/global-teardown.ts' }),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,
  ...(process.env.CI ? { workers: 4 } : {}),
  reporter: process.env.CI ? [['github'], ['blob']] : 'list',
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: '**/rota-cell-layout.e2e.ts' },
  ],
  webServer: [...stackServers(apiCommand), apiSleepsWebServer],
});
