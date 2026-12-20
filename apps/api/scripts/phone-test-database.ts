import { isLocalUrl } from '#src/dev-seed/local-only.js';
import { scriptLog } from '#src/dev-tools/script-logger/script-logger.js';
import {
  databaseUrlOnServer,
  supabasePublicDefaults,
  withClient,
  withSecurityBaselineLock,
} from '#test/fresh-database.js';

const PHONE_TEST_DATABASE = /^rota_ready_phone_\d+$/;

function stop(message: string): never {
  scriptLog.error(message);
  process.exit(1);
}

const [command, database] = process.argv.slice(2);
const serverUrl = process.env.DATABASE_URL;
if (!serverUrl || !isLocalUrl(serverUrl)) {
  stop('phone-test-database only runs against the local database: DATABASE_URL must point at this machine.');
}
if (!database || !PHONE_TEST_DATABASE.test(database) || (command !== 'create' && command !== 'drop')) {
  stop('Usage: phone-test-database.ts create|drop rota_ready_phone_<pr>');
}

const url = databaseUrlOnServer({ serverUrl, database: 'postgres' });
await withClient(url, async (admin) => {
  const name = admin.escapeIdentifier(database);
  if (command === 'drop') {
    await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    return;
  }
  await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${name}`);
});
if (command === 'create') {
  const databaseUrl = databaseUrlOnServer({ serverUrl, database });
  await withSecurityBaselineLock(databaseUrl, () =>
    withClient(databaseUrl, (client) => client.query(supabasePublicDefaults)),
  );
}
scriptLog.info(`${command === 'create' ? 'Created' : 'Dropped'} ${database}`);
