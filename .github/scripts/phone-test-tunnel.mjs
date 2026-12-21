import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { checkAccessLogin } from './phone-test-access-check.mjs';
import { identityOf, stopProcess } from './phone-test-processes.mjs';

const READY_TIMEOUT_MS = 60_000;
const POLL_MS = 500;

export function tunnelConfig({ tunnel, credentialsFile, hostname, publicPort }) {
  return [
    `tunnel: ${tunnel}`,
    `credentials-file: ${credentialsFile}`,
    'ingress:',
    `  - hostname: ${hostname}`,
    `    service: http://127.0.0.1:${publicPort}`,
    '  - service: http_status:404',
    '',
  ].join('\n');
}

function listenWithPlaceholder(port) {
  const server = http.createServer((_request, response) => {
    response.writeHead(503).end();
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

function closeServer(server) {
  if (!server.listening) {
    return Promise.resolve();
  }
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
}

async function isTunnelReady(metricsPort) {
  try {
    const response = await fetch(`http://127.0.0.1:${metricsPort}/ready`, { signal: AbortSignal.timeout(2000) });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitUntilReady({ metricsPort, tunnelProcess }) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (identityOf(tunnelProcess.pid) !== tunnelProcess.identity) {
      return 'cloudflared stopped before the tunnel was ready';
    }
    if (await isTunnelReady(metricsPort)) {
      return;
    }
    await sleep(POLL_MS);
  }
  return 'the tunnel was not ready after 60 seconds';
}

async function whyNotOpen({ metricsPort, tunnelProcess, outsideOrigin }) {
  const notReady = await waitUntilReady({ metricsPort, tunnelProcess });
  if (notReady) {
    return notReady;
  }
  const { isProtected, problems } = await checkAccessLogin({ origin: outsideOrigin });
  if (!isProtected) {
    return problems.join('; ');
  }
}

export async function openTunnelBehindAccess({ publicPort, metricsPort, outsideOrigin, startTunnel }) {
  const placeholder = await listenWithPlaceholder(publicPort);
  let tunnelProcess;
  try {
    tunnelProcess = startTunnel();
  } catch (error) {
    await closeServer(placeholder);
    throw error;
  }
  const reason = await whyNotOpen({ metricsPort, tunnelProcess, outsideOrigin });
  if (reason) {
    await closeServer(placeholder);
    await stopProcess(tunnelProcess);
    return { isOpen: false, reason };
  }
  return { isOpen: true, tunnelProcess, releasePublicPort: () => closeServer(placeholder) };
}
