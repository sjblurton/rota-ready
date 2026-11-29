import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const RUN_PREFIX = 'rota_ready_e2e_run_';
const ABANDONED_AFTER_SECONDS = 60 * 60;

export function newRunDatabaseName(startedAtSeconds: number) {
  return `${RUN_PREFIX}${startedAtSeconds}_${randomBytes(4).toString('hex')}`;
}

function runStartedAtSeconds(database: string) {
  const match = new RegExp(`^${RUN_PREFIX}(\\d+)_[0-9a-f]{8}$`).exec(database);
  return match ? Number(match[1]) : null;
}

function runDatabaseUrls() {
  const adminUrl = process.env.E2E_ADMIN_DATABASE_URL;
  const runUrl = process.env.DATABASE_URL;
  if (!adminUrl || !runUrl) {
    throw new Error('Run this from playwright.config.ts, which sets both database URLs');
  }
  const runDatabase = new URL(runUrl).pathname.slice(1);
  if (runStartedAtSeconds(runDatabase) === null) {
    throw new Error(
      `The journey's database must be named ${RUN_PREFIX}<seconds>_<hex>, not ${runDatabase}`,
    );
  }
  return { adminUrl, runUrl, runDatabase };
}

async function withClient<T>(url: string, work: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

async function dropDatabase(admin: pg.Client, database: string) {
  await admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`);
}

async function dropAbandonedRuns(admin: pg.Client) {
  const { rows } = await admin.query<{ datname: string; connected: boolean; now_seconds: string }>(
    `SELECT d.datname,
            EXISTS (SELECT 1 FROM pg_stat_activity a WHERE a.datname = d.datname) AS connected,
            floor(extract(epoch FROM now())) AS now_seconds
     FROM pg_database d WHERE starts_with(d.datname, $1)`,
    [RUN_PREFIX],
  );
  const abandoned = rows.filter(({ datname, connected, now_seconds }) => {
    const startedAtSeconds = runStartedAtSeconds(datname);
    return (
      startedAtSeconds !== null &&
      !connected &&
      Number(now_seconds) - startedAtSeconds > ABANDONED_AFTER_SECONDS
    );
  });
  for (const { datname } of abandoned) await dropDatabase(admin, datname);
}

export async function createRunDatabase() {
  const { adminUrl, runUrl, runDatabase } = runDatabaseUrls();
  await withClient(adminUrl, async (admin) => {
    await dropAbandonedRuns(admin);
    await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(runDatabase)}`);
  });
  await withClient(runUrl, (client) =>
    client.query(
      readFileSync(new URL('../../api/test/supabase-public-defaults.sql', import.meta.url), 'utf8'),
    ),
  );
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: new URL('../../api', import.meta.url),
    stdio: 'inherit',
  });
}

export async function dropRunDatabase() {
  const { adminUrl, runDatabase } = runDatabaseUrls();
  await withClient(adminUrl, (admin) => dropDatabase(admin, runDatabase));
}

if (import.meta.main) await createRunDatabase();
