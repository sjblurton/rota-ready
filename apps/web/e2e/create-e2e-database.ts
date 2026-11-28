import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import pg from 'pg';

function databaseName(url: string | undefined) {
  if (!url) throw new Error('Run this from playwright.config.ts, which sets both database URLs');
  return new URL(url).pathname.slice(1);
}

const adminUrl = process.env.E2E_ADMIN_DATABASE_URL;
const e2eUrl = process.env.DATABASE_URL;
const e2eDatabase = databaseName(e2eUrl);
if (e2eDatabase === databaseName(adminUrl)) {
  throw new Error(`The journey's database must not be the dev database (${e2eDatabase})`);
}

const admin = new pg.Client({ connectionString: adminUrl });
await admin.connect();
await admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(e2eDatabase)} WITH (FORCE)`);
await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(e2eDatabase)}`);
await admin.end();

const e2eDb = new pg.Client({ connectionString: e2eUrl });
await e2eDb.connect();
await e2eDb.query(
  readFileSync(new URL('../../api/test/supabase-public-defaults.sql', import.meta.url), 'utf8'),
);
await e2eDb.end();

execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
  cwd: new URL('../../api', import.meta.url),
  stdio: 'inherit',
});
