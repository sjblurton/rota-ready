import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DEV_EMAIL, SEEDED_PASSWORD } from '../../apps/api/src/dev-seed/accounts/seeded-logins.ts';
import { waitForServers } from '../../apps/api/src/dev-tools/dev-login/wait-for-servers.ts';
import {
  OUTSIDE_SERVICES_OFF,
  problemWithLocalServices,
  proxyScript,
  tunnelSettings,
  wifiAddress,
} from './phone-test-config.mjs';
import { isPortOwnedBySession } from './phone-test-listeners.mjs';
import { runningOtherPr } from './phone-test-others.mjs';
import { startProcess } from './phone-test-processes.mjs';
import { logFile, readRecord, saveRecord, tunnelConfigFile } from './phone-test-records.mjs';
import { pickFreePort, pickFreePorts, run } from './phone-test-run.mjs';
import { stopPhoneTest } from './phone-test-stop.mjs';
import { openTunnelBehindAccess, tunnelConfig } from './phone-test-tunnel.mjs';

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

async function openTunnel({ context, settings }) {
  const { pr, stateDir, env, record, ports } = context;
  const [publicPort, metricsPort] = await pickFreePorts(2);
  ports.publicPort = publicPort;
  ports.metricsPort = metricsPort;
  const configFile = tunnelConfigFile({ stateDir, pr });
  writeFileSync(configFile, tunnelConfig({ ...settings, publicPort: ports.publicPort }), { mode: 0o600 });
  const startTunnel = () => {
    const started = startProcess({
      name: 'cloudflared',
      command: settings.cloudflared,
      args: ['tunnel', '--config', configFile, '--metrics', `127.0.0.1:${ports.metricsPort}`, '--no-autoupdate', 'run'],
      cwd: stateDir,
      env,
      logFile: logFile({ stateDir, pr, name: 'cloudflared' }),
    });
    record.processes.push(started);
    saveRecord({ stateDir, pr }, record);
    return started;
  };
  return openTunnelBehindAccess({
    publicPort: ports.publicPort,
    metricsPort: ports.metricsPort,
    outsideOrigin: `https://${settings.hostname}`,
    startTunnel,
  });
}

function startRecorded({ context, name, command, args, cwd, env }) {
  const { pr, stateDir, record } = context;
  const started = startProcess({ name, command, args, cwd, env, logFile: logFile({ stateDir, pr, name }) });
  record.processes.push(started);
  saveRecord({ stateDir, pr }, record);
}

function requireOwnPort({ context, name, port }) {
  const recorded = context.record.processes.find((item) => item.name === name);
  if (!isPortOwnedBySession({ port, sessionId: recorded.pid })) {
    throw new Error(
      `Port ${port} is answered by something other than the ${name} this command started, so nothing was opened.`,
    );
  }
}

function proxyOnMain({ repoRoot, env }) {
  return run({
    description: 'Reading the proxy on main',
    command: 'git',
    args: ['show', 'origin/main:.github/scripts/phone-test-proxy.mjs'],
    cwd: repoRoot,
    env,
  });
}

async function buildStack({ context, branch, originOf, bindHost, releasePublicPort = async () => {} }) {
  const { pr, stateDir, repoRoot, env, record, ports } = context;
  const databaseUrl = new URL(env.DATABASE_URL);
  const { worktreeDirectory, databaseName } = context;
  databaseUrl.pathname = `/${databaseName}`;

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
  ports.publicPort ??= await pickFreePort();
  const publicOrigin = originOf(ports.publicPort);
  const appEnv = {
    ...env,
    ...OUTSIDE_SERVICES_OFF,
    DATABASE_URL: databaseUrl.href,
    WEB_URL: publicOrigin,
    VITE_API_URL: '',
  };
  run({
    description: 'Seeding the database',
    command: 'pnpm',
    args: ['--filter', '@rota-ready/api', 'db:seed'],
    cwd: worktreeDirectory,
    env: appEnv,
  });

  ports.apiPort = await pickFreePort();
  const apiOrigin = `http://127.0.0.1:${ports.apiPort}`;
  startRecorded({
    context,
    name: 'api',
    command: 'pnpm',
    args: ['--filter', '@rota-ready/api', 'dev'],
    cwd: worktreeDirectory,
    env: { ...appEnv, PORT: String(ports.apiPort) },
  });
  ports.webPort = await pickFreePort();
  const webOrigin = `http://127.0.0.1:${ports.webPort}`;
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
  requireOwnPort({ context, name: 'api', port: ports.apiPort });
  requireOwnPort({ context, name: 'web', port: ports.webPort });
  await releasePublicPort();
  startRecorded({
    context,
    name: 'proxy',
    command: 'node',
    args: [proxyScript({ repoRoot, worktreeDirectory, mainContents: proxyOnMain({ repoRoot, env }) })],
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
  requireOwnPort({ context, name: 'proxy', port: ports.publicPort });
  return publicOrigin;
}

async function startAndOpen({ context, branch, settings }) {
  const { address } = context;
  if (address) {
    const origin = await buildStack({
      context,
      branch,
      originOf: (publicPort) => `http://${address}:${publicPort}`,
      bindHost: address,
    });
    return { isStarted: true, origin };
  }
  const tunnel = await openTunnel({ context, settings });
  if (!tunnel.isOpen) {
    return {
      isStarted: false,
      lines: [
        `Cloudflare Access is not protecting https://${settings.hostname}, so no tunnel was opened: ${tunnel.reason}`,
      ],
    };
  }
  try {
    const origin = await buildStack({
      context,
      branch,
      originOf: () => `https://${settings.hostname}`,
      bindHost: '127.0.0.1',
      releasePublicPort: tunnel.releasePublicPort,
    });
    return { isStarted: true, origin };
  } finally {
    await tunnel.releasePublicPort();
  }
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
  const other = runningOtherPr({ stateDir, pr });
  if (other) {
    return `PR ${other} is already running, and two links share one address, so requests would be split between them. Run pnpm phone-test:stop ${other} first.`;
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
  const worktreeDirectory = path.resolve(repoRoot, '..', `rota-ready-phone-${pr}`);
  const databaseName = `rota_ready_phone_${pr}`;
  const problem = problemBeforeStart({ pr, stateDir, repoRoot, env, worktreeDirectory, databaseName });
  if (problem) {
    return refusal(problem);
  }
  const address = isWifi ? wifiAddress({ env }) : undefined;
  if (isWifi && !address) {
    return refusal('Found no home network address. Set PHONE_TEST_WIFI_ADDRESS in .env.');
  }
  const settings = tunnelSettings(env);
  if (!isWifi && settings.problem) {
    return refusal(settings.problem);
  }
  const pullRequest = openPullRequest({ pr, repoRoot, env });
  if (pullRequest.problem) {
    return refusal(pullRequest.problem);
  }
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
    ports: {},
  };
  const cleanup = () => stopPhoneTest({ pr, stateDir, repoRoot, env });
  let result;
  try {
    result = await startAndOpen({ context, branch: pullRequest.branch, settings });
  } catch (error) {
    await cleanUpAfter({ failure: error, cleanup });
    throw error;
  }
  if (!result.isStarted) {
    await cleanUpAfter({ failure: new Error(result.lines.join('\n')), cleanup });
    return result;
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
