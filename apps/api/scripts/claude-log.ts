import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { CLAUDE_API_URL, DEFAULT_PROXY_PORT, startClaudeLogProxy } from '#src/dev-tools/claude-log/claude-log-proxy.js';
import { formatLog, parseLog } from '#src/dev-tools/claude-log/claude-log-read.js';

const LOG_FILE = new URL('../../../.claude-log/calls.jsonl', import.meta.url).pathname;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { last: { type: 'string' }, port: { type: 'string' } },
});

if (positionals[0] === 'read') {
  const text = await readFile(LOG_FILE, 'utf8').catch(() => '');
  const last = values.last === undefined ? undefined : Number(values.last);
  if (last !== undefined && (!Number.isSafeInteger(last) || last < 1)) {
    console.error('--last must be a whole number above 0');
    process.exit(1);
  }
  console.log(formatLog(parseLog(text), last));
} else if (positionals.length === 0) {
  const proxy = await startClaudeLogProxy({
    upstream: CLAUDE_API_URL,
    logFile: LOG_FILE,
    port: Number(values.port ?? DEFAULT_PROXY_PORT),
    nodeEnv: process.env.NODE_ENV,
  }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    return process.exit(1);
  });
  console.log(`Logging Claude API calls to ${LOG_FILE}`);
  console.log(`Set ANTHROPIC_BASE_URL=http://127.0.0.1:${String(proxy.port)} in .env and restart the API.`);
} else {
  console.error('Usage: pnpm dev:claude-log [--port <port>] | pnpm dev:claude-log read [--last <n>]');
  process.exit(1);
}
