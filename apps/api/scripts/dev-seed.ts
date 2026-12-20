import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loginBlock, seededEmails } from '#src/dev-seed/seeded-logins.js';
import { waitForServers } from '#src/dev-tools/dev-login/wait-for-servers.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';

const REPOSITORY_ROOT = fileURLToPath(new URL('../../..', import.meta.url));

const current: { child: ChildProcess | null; hasExited: boolean } = { child: null, hasExited: false };

function runPnpm(pnpmArguments: string[]) {
  return new Promise<number>((resolve) => {
    current.hasExited = false;
    current.child = spawn('pnpm', pnpmArguments, { cwd: REPOSITORY_ROOT, stdio: 'inherit' });
    current.child.on('exit', (code) => {
      current.hasExited = true;
      resolve(code ?? 1);
    });
  });
}

process.on('SIGINT', () => undefined);
process.on('SIGTERM', () => {
  current.child?.kill('SIGTERM');
});

const seedArguments = process.argv.slice(2);
const seedCode = await runPnpm(['db:seed', ...seedArguments]);
if (seedCode !== 0) {
  process.exit(seedCode);
}

const readyTimeoutMs = 120_000;
const webUrl = process.env.WEB_URL ?? 'http://localhost:5173';
const apiHealthUrl = `http://localhost:${process.env.PORT ?? '3000'}/api/health`;
const serversRunning = runPnpm(['dev']);
const wereServersReady = await Promise.race([
  waitForServers({ urls: [apiHealthUrl, webUrl], timeoutMs: readyTimeoutMs, intervalMs: 500 }),
  serversRunning.then(() => false),
]);
if (wereServersReady) {
  scriptLog.info(loginBlock({ emails: seededEmails(seedArguments[0]), webUrl }));
}
if (!wereServersReady && !current.hasExited) {
  scriptLog.error(`The servers were not ready after ${String(readyTimeoutMs / 1000)} seconds, so no login is shown.`);
}
process.exit(await serversRunning);
