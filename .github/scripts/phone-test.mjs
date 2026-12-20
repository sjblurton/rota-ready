import path from 'node:path';
import process from 'node:process';
import { stateDirectory } from './phone-test-records.mjs';
import { startPhoneTest } from './phone-test-start.mjs';
import { stopPhoneTest } from './phone-test-stop.mjs';

const USAGE = 'Usage: pnpm phone-test <pr> [--wifi] | pnpm phone-test:stop <pr>';

function say({ stream, lines }) {
  stream.write(`${lines.join('\n')}\n`);
}

async function main({ command, pr, flags }) {
  const shared = {
    pr,
    stateDir: stateDirectory(),
    repoRoot: path.resolve(import.meta.dirname, '../..'),
    env: process.env,
  };
  if (command === 'stop') {
    const { isStopped, lines } = await stopPhoneTest(shared);
    say({ stream: isStopped ? process.stdout : process.stderr, lines });
    return isStopped ? 0 : 1;
  }
  const { isStarted, lines } = await startPhoneTest({ ...shared, isWifi: flags.includes('--wifi') });
  say({ stream: isStarted ? process.stdout : process.stderr, lines });
  return isStarted ? 0 : 1;
}

const [command, pr, ...flags] = process.argv.slice(2);
const isUsageRight =
  ['start', 'stop'].includes(command) && /^\d+$/.test(pr ?? '') && flags.every((flag) => flag === '--wifi');
if (isUsageRight) {
  process.exitCode = await main({ command, pr, flags }).catch((error) => {
    say({ stream: process.stderr, lines: [error.message] });
    return 1;
  });
} else {
  say({ stream: process.stderr, lines: [USAGE] });
  process.exitCode = 2;
}
