import { randomUUID } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import process from 'node:process';
import { pipeline } from 'node:stream';

const AUTH_PATH = /^\/auth\/v1(\/|\?|$)/;
const CLEARED_COOKIE = 'phone_test_cache_cleared';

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
  return { ...Object.fromEntries(kept), host: upstream.host };
}

function forward({ request, response, upstream, runId }) {
  const outgoing = http.request(
    {
      host: upstream.hostname,
      port: upstream.port,
      path: request.url,
      method: request.method,
      headers: headersToUpstream({ request, upstream }),
    },
    (incoming) => {
      response.writeHead(incoming.statusCode, headersFor({ incoming, request, runId }));
      pipeline(incoming, response, () => {});
    },
  );
  outgoing.on('error', () => {
    if (response.headersSent) {
      response.destroy();
      return;
    }
    response.writeHead(502).end();
  });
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

export function createProxy({ webOrigin, authOrigin }) {
  const web = new URL(webOrigin);
  const auth = new URL(authOrigin);
  const runId = randomUUID();
  const server = http.createServer((request, response) => {
    forward({ request, response, upstream: upstreamFor({ url: request.url, web, auth }), runId });
  });
  server.on('upgrade', (request, socket, head) => {
    tunnelUpgrade({ request, socket, head, upstream: web });
  });
  return server;
}

if (import.meta.main) {
  const { PROXY_HOST, PROXY_PORT, PROXY_WEB_ORIGIN, PROXY_AUTH_ORIGIN } = process.env;
  createProxy({ webOrigin: PROXY_WEB_ORIGIN, authOrigin: PROXY_AUTH_ORIGIN }).listen(Number(PROXY_PORT), PROXY_HOST);
}
