import { execFileSync } from 'node:child_process';
import { isLocalUrl } from '#src/dev-seed/local-only.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import {
  databaseUrlOnServer,
  supabasePublicDefaults,
  withClient,
  withSecurityBaselineLock,
} from '#test/fresh-database.js';

const PHONE_TEST_DATABASE = /^rota_ready_phone_\d+$/;
const COMMANDS = ['check', 'create', 'migrate', 'drop'];

function stop(message: string): never {
  scriptLog.error(message);
  process.exit(1);
}

const [command, databaseArgument, apiDirectory] = process.argv.slice(2);
const usage =
  'Usage: phone-test-database.ts check|create|drop rota_ready_phone_<pr> | migrate rota_ready_phone_<pr> <api dir>';
const serverUrl = process.env.DATABASE_URL;
if (!serverUrl || !isLocalUrl(serverUrl)) {
  stop('phone-test-database only runs against the local database: DATABASE_URL must point at this machine.');
}
if (!command || !COMMANDS.includes(command)) {
  stop(usage);
}
if (!databaseArgument || !PHONE_TEST_DATABASE.test(databaseArgument)) {
  stop(usage);
}
const database = databaseArgument;

const databaseUrl = databaseUrlOnServer({ serverUrl, database });

async function exists() {
  return withClient(databaseUrlOnServer({ serverUrl: databaseUrl, database: 'postgres' }), async (admin) => {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
    return rowCount === 1;
  });
}

async function createWithDefaults() {
  await withClient(databaseUrlOnServer({ serverUrl: databaseUrl, database: 'postgres' }), (admin) =>
    admin.query(`CREATE DATABASE ${admin.escapeIdentifier(database)}`),
  );
  await withSecurityBaselineLock(databaseUrl, () =>
    withClient(databaseUrl, (client) => client.query(supabasePublicDefaults)),
  );
}

async function migrateWithPullRequestCopy() {
  if (!apiDirectory) {
    stop('migrate needs the apps/api directory of the PR copy.');
  }
  await withSecurityBaselineLock(databaseUrl, () =>
    Promise.resolve(
      execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
        cwd: apiDirectory,
        env: { ...process.env, DATABASE_URL: databaseUrl },
        stdio: 'inherit',
      }),
    ),
  );
}

if (command === 'check' && (await exists())) {
  stop(`${database} already exists. Drop it with pnpm --filter @rota-ready/api phone-test:database drop ${database}.`);
}
if (command === 'create') {
  await createWithDefaults();
}
if (command === 'migrate') {
  await migrateWithPullRequestCopy();
}
if (command === 'drop') {
  await withClient(databaseUrlOnServer({ serverUrl: databaseUrl, database: 'postgres' }), (admin) =>
    admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`),
  );
}
scriptLog.info(`${command} ${database}: done`);
process.exit(0);
