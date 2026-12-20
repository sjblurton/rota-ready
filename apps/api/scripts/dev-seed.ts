import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loginBlock, seededEmails } from '#src/dev-seed/seeded-logins.js';
import { waitForServers } from '#src/dev-tools/dev-login/wait-for-servers.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';

const REPOSITORY_ROOT = fileURLToPath(new URL('../../..', import.meta.url));
const READY_TIMEOUT_MS = 120_000;
const READY_INTERVAL_MS = 500;

let running: ChildProcess | null = null;
let isRunning = false;

function runPnpm(args: string[]) {
  return new Promise<number>((resolve) => {
    isRunning = true;
    running = spawn('pnpm', args, { cwd: REPOSITORY_ROOT, stdio: 'inherit' });
    running.on('exit', (code) => {
      isRunning = false;
      resolve(code ?? 1);
    });
  });
}

process.on('SIGINT', () => undefined);
process.on('SIGTERM', () => {
  running?.kill('SIGTERM');
});

const seedArguments = process.argv.slice(2);
const seedCode = await runPnpm(['db:seed', ...seedArguments]);
if (seedCode !== 0) {
  process.exit(seedCode);
}

const webUrl = process.env.WEB_URL ?? 'http://localhost:5173';
const apiHealthUrl = `http://localhost:${process.env.PORT ?? '3000'}/api/health`;
const serversRunning = runPnpm(['dev']);
const wereServersReady = await Promise.race([
  waitForServers({ urls: [apiHealthUrl, webUrl], timeoutMs: READY_TIMEOUT_MS, intervalMs: READY_INTERVAL_MS }),
  serversRunning.then(() => false),
]);
if (wereServersReady) {
  scriptLog.info(loginBlock({ emails: seededEmails(seedArguments[0]), webUrl }));
}
if (!wereServersReady && isRunning) {
  scriptLog.error(`The servers were not ready after ${String(READY_TIMEOUT_MS / 1000)} seconds, so no login is shown.`);
}
process.exit(await serversRunning);
