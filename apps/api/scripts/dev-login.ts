import { setTimeout as sleep } from 'node:timers/promises';
import { loginBlock, seededEmails } from '#src/dev-seed/accounts/seeded-logins.js';
import { isAddressInUse, waitForServers } from '#src/dev-tools/dev-login/wait-for-servers.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';

const [command, ticket] = process.argv.slice(2);
const webUrl = process.env.WEB_URL ?? 'http://localhost:5173';
const apiUrl = `http://localhost:${process.env.PORT ?? '3000'}/api/health`;

async function checkExitCode() {
  const results = await Promise.all([webUrl, apiUrl].map(isAddressInUse));
  const taken = [webUrl, apiUrl].find((_url, index) => results[index]);
  if (taken) {
    scriptLog.error(
      `Something is already running at ${taken}. Stop that app before pnpm dev:seed, or run pnpm db:seed.`,
    );
    return 1;
  }
  return 0;
}

if (command === 'check') {
  process.exit(await checkExitCode());
}

if (command !== 'show') {
  scriptLog.error('Usage: dev-login.ts check | show [<issue>]');
  process.exit(1);
}

process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

const wereServersReady = await waitForServers({ urls: [webUrl, apiUrl], timeoutMs: 120_000, intervalMs: 500 });
if (!wereServersReady) {
  scriptLog.error('The servers were not ready after 120 seconds, so no login is shown.');
  process.exit(1);
}
await sleep(1000);
scriptLog.info(loginBlock({ emails: seededEmails(ticket), webUrl }));
