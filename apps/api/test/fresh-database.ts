import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import pg from 'pg';

export const SECURITY_BASELINE_LOCK = 20261117;

export const supabasePublicDefaults = readFileSync(
  new URL('./supabase-public-defaults.sql', import.meta.url),
  'utf8',
);

function clusterAdminUrl(databaseUrl: string) {
  const url = new URL(databaseUrl);
  url.pathname = '/postgres';
  return url.href;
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

export function withSecurityBaselineLock(databaseUrl: string, work: () => Promise<void>) {
  return withClient(clusterAdminUrl(databaseUrl), async (admin) => {
    await admin.query('SELECT pg_advisory_lock($1)', [SECURITY_BASELINE_LOCK]);
    return work();
  });
}

export async function migrateFreshDatabase(databaseUrl: string) {
  await withSecurityBaselineLock(databaseUrl, async () => {
    await withClient(databaseUrl, (client) => client.query(supabasePublicDefaults));
    execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
      cwd: new URL('..', import.meta.url),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    });
  });
}
