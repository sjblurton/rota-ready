import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { waitForServers } from './wait-for-servers.js';

let servers: Server[];

beforeEach(() => {
  servers = [];
});

afterEach(async () => {
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
});

async function listen(status: number) {
  const server = createServer((_request, response) => {
    response.statusCode = status;
    response.end();
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
}

describe('when both servers answer', () => {
  let wasReady: boolean;

  beforeEach(async () => {
    const urls = [await listen(200), await listen(200)];
    wasReady = await waitForServers({ urls, timeoutMs: 2000, intervalMs: 20 });
  });

  it('is ready', () => {
    expect(wasReady).toBe(true);
  });
});

describe('when the second server starts after the first poll', () => {
  let wasReady: boolean;

  beforeEach(async () => {
    const first = await listen(200);
    const second = await listen(200);
    await new Promise((resolve) => servers[1]?.close(resolve));
    const port = new URL(second).port;
    const restarted = createServer((_request, response) => response.end());
    servers.push(restarted);
    setTimeout(() => restarted.listen(Number(port), '127.0.0.1'), 150);
    wasReady = await waitForServers({ urls: [first, second], timeoutMs: 3000, intervalMs: 20 });
  });

  it('waits for it, then is ready', () => {
    expect(wasReady).toBe(true);
  });
});

describe('when one server never answers well', () => {
  let wasReady: boolean;
  let waitedMs: number;

  beforeEach(async () => {
    const urls = [await listen(200), await listen(503)];
    const start = performance.now();
    wasReady = await waitForServers({ urls, timeoutMs: 300, intervalMs: 20 });
    waitedMs = performance.now() - start;
  });

  it('gives up', () => {
    expect(wasReady).toBe(false);
  });

  it('stops at the time limit', () => {
    expect(waitedMs).toBeLessThan(1500);
  });
});
