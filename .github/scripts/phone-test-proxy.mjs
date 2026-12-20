import http from 'node:http';
import net from 'node:net';
import process from 'node:process';
import { pipeline } from 'node:stream';

const AUTH_PATH = /^\/auth\/v1(\/|\?|$)/;

function upstreamFor({ url, web, auth }) {
  if (AUTH_PATH.test(url)) {
    return auth;
  }
  return web;
}

function forward({ request, response, upstream }) {
  const outgoing = http.request(
    {
      host: upstream.hostname,
      port: upstream.port,
      path: request.url,
      method: request.method,
      headers: { ...request.headers, host: upstream.host },
    },
    (incoming) => {
      response.writeHead(incoming.statusCode, incoming.headers);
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
  const server = http.createServer((request, response) => {
    forward({ request, response, upstream: upstreamFor({ url: request.url, web, auth }) });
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
