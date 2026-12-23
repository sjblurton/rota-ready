import { randomUUID } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import process from 'node:process';
import { pipeline } from 'node:stream';
import { buffer } from 'node:stream/consumers';

const AUTH_PATH = /^\/auth\/v1(\/|\?|$)/;
const CLEARED_COOKIE = 'phone_test_cache_cleared';
const PHONE_COPY_DIRECTORY = /[\\/]rota-ready-phone-(\d+)[\\/]/;
const BADGE_STYLE = [
  'position:fixed',
  'top:env(safe-area-inset-top,0px)',
  'left:env(safe-area-inset-left,0px)',
  'z-index:2147483647',
  'pointer-events:none',
  'padding:0 4px',
  'border-radius:0 0 4px 0',
  'background:#000',
  'color:#fff',
  'font:600 10px/14px system-ui,sans-serif',
].join(';');

export function prServed({ env, scriptDirectory }) {
  return env.PROXY_PR ?? PHONE_COPY_DIRECTORY.exec(scriptDirectory)?.[1];
}

function keepTitleStartingWith(start) {
  const keep = () => {
    if (!globalThis.document.title.startsWith(start)) {
      globalThis.document.title = `${start}${globalThis.document.title}`;
    }
  };
  new globalThis.MutationObserver(keep).observe(globalThis.document.head, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  keep();
}

function withBadge({ html, pr }) {
  const label = `PR #${pr}`;
  const badge = `<div style="${BADGE_STYLE}">${label}</div>`;
  const script = `<script>(${keepTitleStartingWith})(${JSON.stringify(`${label} · `)})</script>`;
  return html.replace('</body>', () => `${badge}${script}</body>`);
}

function upstreamFor({ url, web, auth }) {
  if (AUTH_PATH.test(url)) {
    return auth;
  }
  return web;
}

function isPageLoad(request) {
  if (request.method !== 'GET') {
    return false;
  }
  return request.headers['sec-fetch-dest'] === 'document' || (request.headers.accept ?? '').includes('text/html');
}

function hasClearedCache({ request, runId }) {
  return (request.headers.cookie ?? '').split(/;\s*/).includes(`${CLEARED_COOKIE}=${runId}`);
}

function headersFor({ incoming, request, runId }) {
  const headers = { ...incoming.headers, 'cache-control': 'no-store' };
  delete headers.etag;
  delete headers['last-modified'];
  delete headers.expires;
  if (!isPageLoad(request) || hasClearedCache({ request, runId })) {
    return headers;
  }
  const existing = [headers['set-cookie'] ?? []].flat();
  headers['set-cookie'] = [...existing, `${CLEARED_COOKIE}=${runId}; Path=/; Secure; SameSite=Lax`];
  headers['clear-site-data'] = '"cache"';
  return headers;
}

const CONDITIONAL_HEADERS = new Set(['if-none-match', 'if-modified-since', 'if-range']);

function headersToUpstream({ request, upstream }) {
  const kept = Object.entries(request.headers).filter(([name]) => !CONDITIONAL_HEADERS.has(name));
  const headers = { ...Object.fromEntries(kept), host: upstream.host };
  if (isPageLoad(request)) {
    delete headers['accept-encoding'];
  }
  return headers;
}

function takesBadge({ request, incoming, pr }) {
  const isHtml = (incoming.headers['content-type'] ?? '').includes('text/html');
  return Boolean(pr) && request.method === 'GET' && isHtml && !incoming.headers['content-encoding'];
}

function answerFailure(response) {
  if (response.headersSent) {
    response.destroy();
    return;
  }
  response.writeHead(502).end();
}

async function sendBadged({ incoming, response, headers, pr }) {
  const page = await buffer(incoming);
  const body = withBadge({ html: page.toString('utf8'), pr });
  delete headers['transfer-encoding'];
  response.writeHead(incoming.statusCode, { ...headers, 'content-length': Buffer.byteLength(body) });
  response.end(body);
}

function forward({ request, response, upstream, runId, pr }) {
  const outgoing = http.request(
    {
      host: upstream.hostname,
      port: upstream.port,
      path: request.url,
      method: request.method,
      headers: headersToUpstream({ request, upstream }),
    },
    (incoming) => {
      const headers = headersFor({ incoming, request, runId });
      if (takesBadge({ request, incoming, pr })) {
        sendBadged({ incoming, response, headers, pr }).catch(() => answerFailure(response));
        return;
      }
      response.writeHead(incoming.statusCode, headers);
      pipeline(incoming, response, () => {});
    },
  );
  outgoing.on('error', () => answerFailure(response));
  response.on('close', () => outgoing.destroy());
  pipeline(request, outgoing, () => {});
}

function tunnelUpgrade({ request, socket, head, upstream }) {
  const connection = net.connect(Number(upstream.port), upstream.hostname, () => {
    const headerLines = [];
    for (let index = 0; index < request.rawHeaders.length; index += 2) {
      const name = request.rawHeaders[index];
      const value = name.toLowerCase() === 'host' ? upstream.host : request.rawHeaders[index + 1];
      headerLines.push(`${name}: ${value}`);
    }
    connection.write(`${request.method} ${request.url} HTTP/1.1\r\n${headerLines.join('\r\n')}\r\n\r\n`);
    connection.write(head);
    socket.pipe(connection);
    connection.pipe(socket);
  });
  connection.on('error', () => socket.destroy());
  socket.on('error', () => connection.destroy());
}

export function createProxy({ webOrigin, authOrigin, pr }) {
  const web = new URL(webOrigin);
  const auth = new URL(authOrigin);
  const runId = randomUUID();
  const server = http.createServer((request, response) => {
    forward({ request, response, upstream: upstreamFor({ url: request.url, web, auth }), runId, pr });
  });
  server.on('upgrade', (request, socket, head) => {
    tunnelUpgrade({ request, socket, head, upstream: web });
  });
  return server;
}

if (import.meta.main) {
  const { PROXY_HOST, PROXY_PORT, PROXY_WEB_ORIGIN, PROXY_AUTH_ORIGIN } = process.env;
  const pr = prServed({ env: process.env, scriptDirectory: import.meta.dirname });
  createProxy({ webOrigin: PROXY_WEB_ORIGIN, authOrigin: PROXY_AUTH_ORIGIN, pr }).listen(
    Number(PROXY_PORT),
    PROXY_HOST,
  );
}
