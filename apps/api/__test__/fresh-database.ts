import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import pg from 'pg';

const run = promisify(execFile);

export const SECURITY_BASELINE_LOCK = 20_261_117;

export const supabasePublicDefaults = readFileSync(new URL('./supabase-public-defaults.sql', import.meta.url), 'utf8');

type DatabaseUrlOnServerArguments = { serverUrl: string; database: string };

export function databaseUrlOnServer({ serverUrl, database }: DatabaseUrlOnServerArguments) {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.href;
}

function clusterAdminUrl(databaseUrl: string) {
  return databaseUrlOnServer({ serverUrl: databaseUrl, database: 'postgres' });
}

export async function withClient<T>(url: string, work: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export function withSecurityBaselineLock<T>(databaseUrl: string, work: () => Promise<T>) {
  return withClient(clusterAdminUrl(databaseUrl), async (admin) => {
    await admin.query('SELECT pg_advisory_lock($1)', [SECURITY_BASELINE_LOCK]);
    return work();
  });
}

export async function migrateFreshDatabase(databaseUrl: string) {
  await withSecurityBaselineLock(databaseUrl, async () => {
    await withClient(databaseUrl, (client) => client.query(supabasePublicDefaults));
    await run('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
      cwd: new URL('..', import.meta.url),
      env: { ...process.env, DATABASE_URL: databaseUrl },
    });
  });
}
