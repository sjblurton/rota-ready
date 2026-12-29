import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { defineConfig, devices } from '@playwright/test';
import { newRunDatabaseName } from './e2e/run-database';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const isInCi = !!process.env.CI;
const isUsingDevelopmentServers = process.env.E2E_USE_DEV_SERVERS === 'true' && !isInCi;
const isIsolated = !isUsingDevelopmentServers;
const isAgainstBuilds = process.env.E2E_BUILDS === 'true';
const shouldReuseExistingServer = isUsingDevelopmentServers;

function listenOnFreePort() {
  return new Promise<Server>((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, () => resolve(server));
  });
}

function portOf(server: Server) {
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The test server is not listening on a port');
  }
  return String(address.port);
}

async function pickFreePorts() {
  const servers = await Promise.all(Array.from({ length: 4 }, () => listenOnFreePort()));
  const [api, web, anthropicStub, govUkStub] = servers.map(portOf);
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  return {
    E2E_API_PORT: api,
    E2E_WEB_PORT: web,
    E2E_ANTHROPIC_STUB_PORT: anthropicStub,
    E2E_GOV_UK_STUB_PORT: govUkStub,
  };
}

function runDatabaseEnv() {
  const developmentDatabaseUrl = process.env.DATABASE_URL;
  if (!developmentDatabaseUrl) {
    throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  }
  const runDatabaseUrl = new URL(developmentDatabaseUrl);
  runDatabaseUrl.pathname = `/${newRunDatabaseName(Math.floor(Date.now() / 1000))}`;
  return { DATABASE_URL: runDatabaseUrl.href, E2E_ADMIN_DATABASE_URL: developmentDatabaseUrl };
}

const isWorkerInheritingRunnerEnv = process.env.E2E_RUN_CONFIGURED === 'true';
if (!isWorkerInheritingRunnerEnv) {
  Object.assign(process.env, isIsolated ? await pickFreePorts() : {});
  Object.assign(process.env, shouldReuseExistingServer ? {} : runDatabaseEnv());
  process.env.E2E_OPERATOR_EMAIL = `e2e-operator-${randomUUID()}@example.com`;
  process.env.E2E_RUN_CONFIGURED = 'true';
}

const apiPort = isIsolated ? Number(process.env.E2E_API_PORT) : 3000;
const webPort = isIsolated ? Number(process.env.E2E_WEB_PORT) : 5173;
const anthropicStubPort = isIsolated ? Number(process.env.E2E_ANTHROPIC_STUB_PORT) : 3001;
const govUkStubPort = isIsolated ? Number(process.env.E2E_GOV_UK_STUB_PORT) : 3002;

const apiCommand = isAgainstBuilds ? 'pnpm --filter @rota-ready/api start' : 'pnpm --filter @rota-ready/api dev';
const webCommand = isAgainstBuilds ? 'vite preview' : 'vite';
export function stackServers(apiCommand: string) {
  return [
    {
      command: 'node e2e/anthropic-stub.ts',
      url: `http://localhost:${anthropicStubPort}/health`,
      env: { ANTHROPIC_STUB_PORT: String(anthropicStubPort) },
      reuseExistingServer: shouldReuseExistingServer,
    },
    {
      command: 'node e2e/gov-uk-stub.ts',
      url: `http://localhost:${govUkStubPort}/health`,
      env: { GOV_UK_STUB_PORT: String(govUkStubPort) },
      reuseExistingServer: shouldReuseExistingServer,
    },
    {
      command: shouldReuseExistingServer ? apiCommand : `node e2e/run-database.ts && ${apiCommand}`,
      url: `http://localhost:${apiPort}/api/health`,
      stdout: 'pipe' as const,
      env: {
        LOG_LEVEL: 'error',
        PORT: String(apiPort),
        WEB_URL: `http://localhost:${webPort}`,
        ANTHROPIC_API_KEY: 'stub-key',
        DRAFT_ENABLED: 'true',
        DRAFT_PER_MONTH: '20',
        DRAFT_PER_10_MINUTES: '10',
        OPERATOR_EMAILS: process.env.E2E_OPERATOR_EMAIL ?? '',
        ANTHROPIC_BASE_URL: `http://localhost:${anthropicStubPort}`,
        BANK_HOLIDAYS_URL: `http://localhost:${govUkStubPort}/bank-holidays.json`,
      },
      reuseExistingServer: shouldReuseExistingServer,
    },
    {
      command: `pnpm --filter @rota-ready/web exec ${webCommand} --port ${webPort} --strictPort`,
      url: `http://localhost:${webPort}`,
      env: { API_PROXY_TARGET: `http://localhost:${apiPort}` },
      reuseExistingServer: shouldReuseExistingServer,
    },
  ];
}

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  testIgnore: isAgainstBuilds ? [] : '**/staff-app-offline*.e2e.ts',
  ...(!shouldReuseExistingServer && { globalTeardown: './e2e/global-teardown.ts' }),
  forbidOnly: isInCi,
  retries: isInCi ? 1 : 0,
  failOnFlakyTests: isInCi,
  ...(isInCi && { workers: 4 }),
  reporter: isInCi ? [['github'], ['blob']] : 'list',
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: '**/rota-cell-layout.e2e.ts' },
  ],
  webServer: stackServers(apiCommand),
});
