import http from 'node:http';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pickFreePorts } from './phone-test-run.mjs';
import { identityOf, startProcess } from './phone-test-processes.mjs';
import { openTunnelBehindAccess, tunnelConfig } from './phone-test-tunnel.mjs';

const ACCESS_LOGIN = 'https://team.cloudflareaccess.com/cdn-cgi/access/login/phone.example.com';

const STAND_IN_FOR_CLOUDFLARED = `#!/usr/bin/env node
import http from 'node:http';
const address = process.argv[process.argv.indexOf('--metrics') + 1];
const port = Number(address.split(':')[1]);
if (process.env.STAND_IN_EXITS_EARLY) {
  setTimeout(() => process.exit(1), 300);
} else {
  http.createServer((_request, response) => response.end('ok')).listen(port, '127.0.0.1');
}
`;

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

describe('openTunnelBehindAccess', () => {
  let directory;
  let ports;
  let access;
  let outsideOrigin;
  let tunnelProcess;
  let appStatusDuringCheck;
  let result;

  function stand({ env = {} } = {}) {
    return () => {
      tunnelProcess = startProcess({
        name: 'cloudflared',
        command: path.join(directory, 'cloudflared.mjs'),
        args: ['tunnel', '--metrics', `127.0.0.1:${ports.metricsPort}`],
        cwd: directory,
        env: { ...process.env, ...env },
        logFile: path.join(directory, 'cloudflared.log'),
      });
      return tunnelProcess;
    };
  }

  function accessThat({ isProtecting }) {
    appStatusDuringCheck = [];
    access = http.createServer(async (_request, response) => {
      const throughTunnel = await fetch(`http://127.0.0.1:${ports.publicPort}/`).catch(() => ({
        status: 'unreachable',
      }));
      appStatusDuringCheck.push(throughTunnel.status);
      if (isProtecting) {
        response.writeHead(302, { location: ACCESS_LOGIN }).end();
        return;
      }
      response.writeHead(200).end('the app');
    });
    return listen(access);
  }

  beforeEach(async () => {
    directory = mkdtempSync(path.join(tmpdir(), 'phone-test-tunnel-'));
    writeFileSync(path.join(directory, 'cloudflared.mjs'), STAND_IN_FOR_CLOUDFLARED);
    chmodSync(path.join(directory, 'cloudflared.mjs'), 0o755);
    const [publicPort, metricsPort] = await pickFreePorts(2);
    ports = { publicPort, metricsPort };
  });

  afterEach(async () => {
    if (tunnelProcess) {
      await import('./phone-test-processes.mjs').then(({ stopProcess }) => stopProcess(tunnelProcess));
    }
    access?.closeAllConnections();
    access?.close();
    rmSync(directory, { recursive: true, force: true });
  });

  describe('when Access sends every path to its login', () => {
    beforeEach(async () => {
      outsideOrigin = await accessThat({ isProtecting: true });
      result = await openTunnelBehindAccess({ ...ports, outsideOrigin, startTunnel: stand() });
    });

    it('opens the tunnel', () => {
      expect(result.isOpen).toBe(true);
    });

    it('keeps cloudflared running', () => {
      expect(identityOf(tunnelProcess.pid)).toBe(tunnelProcess.identity);
    });

    it('serves nothing from the address behind the tunnel while it checks', () => {
      expect(appStatusDuringCheck).toEqual([503, 503, 503]);
    });

    it('keeps serving nothing from the address until the app takes it over', async () => {
      const response = await fetch(`http://127.0.0.1:${ports.publicPort}/`);
      await result.releasePublicPort();
      expect(response.status).toBe(503);
    });

    it('frees the address for the app when it is released', async () => {
      await result.releasePublicPort();
      const server = http.createServer();
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(ports.publicPort, '127.0.0.1', resolve);
      });
      server.close();
    });
  });

  describe('when the address is open to the web', () => {
    beforeEach(async () => {
      outsideOrigin = await accessThat({ isProtecting: false });
      result = await openTunnelBehindAccess({ ...ports, outsideOrigin, startTunnel: stand() });
    });

    it('refuses to open the tunnel', () => {
      expect(result.isOpen).toBe(false);
    });

    it('says which paths were open', () => {
      expect(result.reason).toContain('/api/health was not sent to the Cloudflare Access login (it answered 200)');
    });

    it('closes the tunnel', () => {
      expect(identityOf(tunnelProcess.pid)).toBeUndefined();
    });

    it('serves nothing from the address behind the tunnel while it checks', () => {
      expect(appStatusDuringCheck).toEqual([503, 503, 503]);
    });

    it('frees the address for the app', async () => {
      const server = http.createServer();
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(ports.publicPort, '127.0.0.1', resolve);
      });
      server.close();
    });
  });

  describe('when cloudflared stops before the tunnel is ready', () => {
    beforeEach(async () => {
      outsideOrigin = await accessThat({ isProtecting: true });
      result = await openTunnelBehindAccess({
        ...ports,
        outsideOrigin,
        startTunnel: stand({ env: { STAND_IN_EXITS_EARLY: '1' } }),
      });
    });

    it('refuses to open the tunnel', () => {
      expect(result).toEqual({ isOpen: false, reason: 'cloudflared stopped before the tunnel was ready' });
    });

    it('never asked Access', () => {
      expect(appStatusDuringCheck).toEqual([]);
    });
  });
});

describe('tunnelConfig', () => {
  it('sends only the one hostname to the public port and answers 404 to everything else', () => {
    expect(
      tunnelConfig({
        tunnel: 'tunnel-id',
        credentialsFile: '/credentials.json',
        hostname: 'phone.example.com',
        publicPort: 4321,
      }),
    ).toBe(
      [
        'tunnel: tunnel-id',
        'credentials-file: /credentials.json',
        'ingress:',
        '  - hostname: phone.example.com',
        '    service: http://127.0.0.1:4321',
        '  - service: http_status:404',
        '',
      ].join('\n'),
    );
  });
});
