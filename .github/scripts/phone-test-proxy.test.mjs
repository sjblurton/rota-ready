import http from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createProxy } from './phone-test-proxy.mjs';

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

function close(server) {
  server.closeAllConnections();
  return new Promise((resolve) => server.close(resolve));
}

async function answerOf(url) {
  const response = await fetch(url);
  return response.json();
}

function upstreamNamed(name) {
  return http.createServer((request, response) => {
    response.end(JSON.stringify({ name, url: request.url, host: request.headers.host }));
  });
}

describe('the phone test proxy', () => {
  let web;
  let auth;
  let proxy;
  let proxyOrigin;
  let webOrigin;

  beforeEach(async () => {
    web = upstreamNamed('web');
    auth = upstreamNamed('auth');
    webOrigin = await listen(web);
    proxy = createProxy({ webOrigin, authOrigin: await listen(auth) });
    proxyOrigin = await listen(proxy);
  });

  afterEach(async () => {
    await Promise.all([web, auth, proxy].map(close));
  });

  describe('when a sign-in path is requested', () => {
    let answer;

    beforeEach(async () => {
      answer = await answerOf(`${proxyOrigin}/auth/v1/token?grant_type=password`);
    });

    it('goes to the sign-in service', () => {
      expect(answer.name).toBe('auth');
    });

    it('keeps the path and the query', () => {
      expect(answer.url).toBe('/auth/v1/token?grant_type=password');
    });
  });

  describe('when any other path is requested under the public address', () => {
    let answer;

    beforeEach(async () => {
      answer = await answerOf(`${proxyOrigin}/api/health`);
    });

    it('goes to the web app', () => {
      expect(answer.name).toBe('web');
    });

    it('asks the web app for its own address, so Vite sees a host it knows', () => {
      expect(answer.host).toBe(new URL(webOrigin).host);
    });
  });

  describe('when a path only starts like the sign-in path', () => {
    it('goes to the web app', async () => {
      const answer = await answerOf(`${proxyOrigin}/auth/v1x`);
      expect(answer.name).toBe('web');
    });
  });

  describe('when the web app is not running', () => {
    it('answers 502', async () => {
      await close(web);
      const response = await fetch(`${proxyOrigin}/`);
      expect(response.status).toBe(502);
    });
  });

  describe('when the web app cuts a response off after sending its headers', () => {
    let nextAnswer;

    beforeEach(async () => {
      web.removeAllListeners('request');
      web.on('request', (request, response) => {
        if (request.url === '/cut') {
          response.writeHead(200, { 'content-length': '100' });
          response.write('part');
          request.socket.destroy();
          return;
        }
        response.end(JSON.stringify({ name: 'web' }));
      });
      await fetch(`${proxyOrigin}/cut`)
        .then((response) => response.text())
        .catch(() => {});
      nextAnswer = await answerOf(`${proxyOrigin}/next`);
    });

    it('keeps answering other requests', () => {
      expect(nextAnswer.name).toBe('web');
    });
  });

  describe('when the phone disconnects during a slow response', () => {
    let upstreamClosing;

    beforeEach(async () => {
      upstreamClosing = new Promise((resolve) => {
        web.removeAllListeners('request');
        web.on('request', (request, response) => {
          response.writeHead(200);
          response.write('start');
          response.on('close', resolve);
        });
      });
      const controller = new AbortController();
      const response = await fetch(`${proxyOrigin}/slow`, { signal: controller.signal });
      await response.body.getReader().read();
      controller.abort();
    });

    it('closes the request to the web app', async () => {
      await expect(upstreamClosing).resolves.toBeUndefined();
    });
  });
});
