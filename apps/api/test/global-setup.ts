import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

const RUN_DATABASE_PREFIX = 'rota_ready_test_run_';
const RUN_DATABASE_PATTERN = new RegExp(`^${RUN_DATABASE_PREFIX}(\\d+)_[0-9a-f]+_`);
const ABANDONED_RUN_AGE_SECONDS = 6 * 60 * 60;

function urlForDatabase(serverUrl: string, database: string) {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.href;
}

async function dropAbandonedRunDatabases(admin: pg.Client, nowSeconds: number) {
  const { rows } = await admin.query<{ datname: string }>(
    'SELECT datname FROM pg_database WHERE starts_with(datname, $1)',
    [RUN_DATABASE_PREFIX],
  );
  const abandoned = rows
    .map(({ datname }) => ({ datname, startedAt: Number(RUN_DATABASE_PATTERN.exec(datname)?.[1]) }))
    .filter(({ startedAt }) => nowSeconds - startedAt > ABANDONED_RUN_AGE_SECONDS);
  for (const { datname } of abandoned) {
    await admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(datname)} WITH (FORCE)`);
  }
}

async function migrateTemplate(templateUrl: string) {
  const template = new pg.Client({ connectionString: templateUrl });
  await template.connect();
  await template.query(
    readFileSync(new URL('./supabase-public-defaults.sql', import.meta.url), 'utf8'),
  );
  await template.end();

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, DATABASE_URL: templateUrl },
    stdio: 'pipe',
  });
}

export default async function setup(project: TestProject) {
  const adminUrl = project.config.env.DATABASE_URL;
  if (!adminUrl) throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  const nowSeconds = Math.floor(Date.now() / 1000);
  const run = `${RUN_DATABASE_PREFIX}${nowSeconds}_${randomBytes(4).toString('hex')}`;
  const template = `${run}_template`;
  const workerDatabases = Array.from(
    { length: project.config.maxWorkers },
    (_, index) => `${run}_w${index + 1}`,
  );
  const runDatabases = [template, ...workerDatabases];

  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();

  async function dropRunDatabases() {
    for (const database of runDatabases) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    }
    await admin.end();
  }

  try {
    await dropAbandonedRunDatabases(admin, nowSeconds);
    await admin.query(`CREATE DATABASE ${template}`);
    await migrateTemplate(urlForDatabase(adminUrl, template));
    for (const database of workerDatabases) {
      await admin.query(`CREATE DATABASE ${database} TEMPLATE ${template}`);
    }
  } catch (error) {
    await dropRunDatabases();
    throw error;
  }

  project.provide(
    'workerDatabaseUrls',
    workerDatabases.map((database) => urlForDatabase(adminUrl, database)),
  );

  return dropRunDatabases;
}

declare module 'vitest' {
  export interface ProvidedContext {
    workerDatabaseUrls: string[];
  }
}
