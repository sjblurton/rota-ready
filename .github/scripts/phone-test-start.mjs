import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DEV_EMAIL, SEEDED_PASSWORD } from '../../apps/api/src/dev-seed/accounts/seeded-logins.ts';
import { waitForServers } from '../../apps/api/src/dev-tools/dev-login/wait-for-servers.ts';
import { problemWithLocalServices, wifiAddress } from './phone-test-config.mjs';
import { startProcess } from './phone-test-processes.mjs';
import { logFile, readRecord, saveRecord } from './phone-test-records.mjs';
import { pickFreePorts, run } from './phone-test-run.mjs';
import { stopPhoneTest } from './phone-test-stop.mjs';

const SERVER_TIMEOUT_MS = 180_000;

function refusal(message) {
  return { isStarted: false, lines: [message] };
}

function openPullRequest({ pr, repoRoot, env }) {
  const output = run({
    description: `Reading PR ${pr}`,
    command: 'gh',
    args: ['pr', 'view', pr, '--json', 'headRefName,state'],
    cwd: repoRoot,
    env,
  });
  const { headRefName, state } = JSON.parse(output);
  if (state !== 'OPEN') {
    return { problem: `PR ${pr} is ${state.toLowerCase()}, not open.` };
  }
  return { branch: headRefName };
}

function startRecorded({ context, name, command, args, cwd, env }) {
  const { pr, stateDir, record } = context;
  const started = startProcess({ name, command, args, cwd, env, logFile: logFile({ stateDir, pr, name }) });
  record.processes.push(started);
  saveRecord({ stateDir, pr }, record);
}

async function buildStack({ context, branch, publicOrigin, bindHost }) {
  const { pr, stateDir, repoRoot, env, record, ports } = context;
  const databaseUrl = new URL(env.DATABASE_URL);
  const { worktreeDirectory, databaseName } = context;
  databaseUrl.pathname = `/${databaseName}`;
  const apiOrigin = `http://127.0.0.1:${ports.apiPort}`;
  const webOrigin = `http://127.0.0.1:${ports.webPort}`;

  record.worktreeDirectory = worktreeDirectory;
  saveRecord({ stateDir, pr }, record);
  run({
    description: 'Making the worktree',
    command: 'bash',
    args: ['.github/scripts/worktree.sh', worktreeDirectory, branch],
    cwd: repoRoot,
    env,
  });
  record.databaseName = databaseName;
  saveRecord({ stateDir, pr }, record);
  run({
    description: 'Creating the database',
    command: 'pnpm',
    args: ['--filter', '@rota-ready/api', 'phone-test:database', 'create', databaseName],
    cwd: repoRoot,
    env,
  });
  run({
    description: 'Migrating the database with the PR’s own migrations',
    command: 'pnpm',
    args: [
      '--filter',
      '@rota-ready/api',
      'phone-test:database',
      'migrate',
      databaseName,
      path.join(worktreeDirectory, 'apps/api'),
    ],
    cwd: repoRoot,
    env,
  });
  const appEnv = {
    ...env,
    DATABASE_URL: databaseUrl.href,
    WEB_URL: publicOrigin,
    VITE_API_URL: '',
    DRAFT_ENABLED: 'false',
  };
  run({
    description: 'Seeding the database',
    command: 'pnpm',
    args: ['--filter', '@rota-ready/api', 'db:seed'],
    cwd: worktreeDirectory,
    env: appEnv,
  });

  startRecorded({
    context,
    name: 'api',
    command: 'pnpm',
    args: ['--filter', '@rota-ready/api', 'dev'],
    cwd: worktreeDirectory,
    env: { ...appEnv, PORT: String(ports.apiPort) },
  });
  startRecorded({
    context,
    name: 'web',
    command: 'pnpm',
    args: [
      '--filter',
      '@rota-ready/web',
      'exec',
      'vite',
      '--host',
      '127.0.0.1',
      '--port',
      String(ports.webPort),
      '--strictPort',
    ],
    cwd: worktreeDirectory,
    env: { ...appEnv, API_PROXY_TARGET: apiOrigin, VITE_SUPABASE_URL: publicOrigin },
  });
  const areServersReady = await waitForServers({
    urls: [`${apiOrigin}/api/health`, webOrigin],
    timeoutMs: SERVER_TIMEOUT_MS,
    intervalMs: 500,
  });
  if (!areServersReady) {
    throw new Error(
      `The API and the web app were not ready after ${SERVER_TIMEOUT_MS / 1000} seconds. See ${path.join(stateDir, `pr-${pr}-*.log`)}.`,
    );
  }
  startRecorded({
    context,
    name: 'proxy',
    command: 'node',
    args: [path.join(repoRoot, '.github/scripts/phone-test-proxy.mjs')],
    cwd: repoRoot,
    env: {
      ...env,
      PROXY_HOST: bindHost,
      PROXY_PORT: String(ports.publicPort),
      PROXY_WEB_ORIGIN: webOrigin,
      PROXY_AUTH_ORIGIN: env.SUPABASE_URL,
    },
  });
  const isProxyReady = await waitForServers({
    urls: [`http://${bindHost}:${ports.publicPort}/`],
    timeoutMs: 30_000,
    intervalMs: 250,
  });
  if (!isProxyReady) {
    throw new Error('The proxy was not ready after 30 seconds.');
  }
}

async function startAndOpen({ context, branch }) {
  const { address, ports } = context;
  const origin = `http://${address}:${ports.publicPort}`;
  await buildStack({ context, branch, publicOrigin: origin, bindHost: address });
  return { isStarted: true, origin };
}

async function cleanUpAfter({ failure, cleanup }) {
  const outcome = await cleanup().catch((error) => ({ isStopped: false, lines: [error.message] }));
  if (outcome.isStopped) {
    return;
  }
  throw new Error(`${failure.message}\nCleaning up also failed: ${outcome.lines.join('\n')}`, { cause: failure });
}

function problemBeforeStart({ pr, stateDir, repoRoot, env, worktreeDirectory, databaseName }) {
  const problem = problemWithLocalServices(env);
  if (problem) {
    return problem;
  }
  if (readRecord({ stateDir, pr })) {
    return `PR ${pr} is already recorded as running. Run pnpm phone-test:stop ${pr} first.`;
  }
  if (existsSync(worktreeDirectory)) {
    return `${worktreeDirectory} already exists, so nothing was made. Remove it or move it away first.`;
  }
  try {
    run({
      description: 'Checking the database',
      command: 'pnpm',
      args: ['--filter', '@rota-ready/api', 'phone-test:database', 'check', databaseName],
      cwd: repoRoot,
      env,
    });
  } catch (error) {
    return error.message;
  }
}

export async function startPhoneTest({ pr, isWifi, stateDir, repoRoot, env }) {
  if (!isWifi) {
    return refusal('Only --wifi works so far: the Cloudflare Tunnel is a later part of #744.');
  }
  const worktreeDirectory = path.resolve(repoRoot, '..', `rota-ready-phone-${pr}`);
  const databaseName = `rota_ready_phone_${pr}`;
  const problem = problemBeforeStart({ pr, stateDir, repoRoot, env, worktreeDirectory, databaseName });
  if (problem) {
    return refusal(problem);
  }
  const address = wifiAddress({ env });
  if (!address) {
    return refusal('Found no home network address. Set PHONE_TEST_WIFI_ADDRESS in .env.');
  }
  const pullRequest = openPullRequest({ pr, repoRoot, env });
  if (pullRequest.problem) {
    return refusal(pullRequest.problem);
  }
  const [publicPort, apiPort, webPort] = await pickFreePorts(3);
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const record = { pr, processes: [] };
  saveRecord({ stateDir, pr }, record);
  const context = {
    pr,
    stateDir,
    repoRoot,
    env,
    record,
    address,
    worktreeDirectory,
    databaseName,
    ports: { publicPort, apiPort, webPort },
  };
  const cleanup = () => stopPhoneTest({ pr, stateDir, repoRoot, env });
  let result;
  try {
    result = await startAndOpen({ context, branch: pullRequest.branch });
  } catch (error) {
    await cleanUpAfter({ failure: error, cleanup });
    throw error;
  }
  return {
    isStarted: true,
    lines: [
      `Link: ${result.origin}`,
      `Sign in: ${DEV_EMAIL} / ${SEEDED_PASSWORD}`,
      `Stop it with: pnpm phone-test:stop ${pr}`,
    ],
  };
}
