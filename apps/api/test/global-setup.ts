import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import type { TestProject } from 'vitest/node';

const RUN_PREFIX = 'rota_ready_test_run_';
const TEMPLATE_SUFFIX = '_template';
const ABANDONED_AFTER_SECONDS = 60 * 60;

function newRunName(startedAtSeconds: number) {
  return `${RUN_PREFIX}${startedAtSeconds}_${randomBytes(4).toString('hex')}`;
}

function parseRunDatabase(database: string) {
  const match = new RegExp(`^(${RUN_PREFIX}(\\d+)_[0-9a-f]{8})_`).exec(database);
  if (!match) return null;
  return { run: match[1], startedAtSeconds: Number(match[2]) };
}

function urlForDatabase(serverUrl: string, database: string) {
  const url = new URL(serverUrl);
  url.pathname = `/${database}`;
  return url.href;
}

async function withAdmin<T>(adminUrl: string, work: (admin: pg.Client) => Promise<T>) {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    return await work(admin);
  } finally {
    await admin.end();
  }
}

async function dropDatabases(admin: pg.Client, databases: string[]) {
  const results = await Promise.allSettled(
    databases.map((database) =>
      admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`),
    ),
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (failure) throw failure.reason;
}

async function dropAbandonedRuns(admin: pg.Client, nowSeconds: number) {
  const { rows } = await admin.query<{ datname: string; connected: boolean }>(
    `SELECT d.datname,
            EXISTS (SELECT 1 FROM pg_stat_activity a WHERE a.datname = d.datname) AS connected
     FROM pg_database d WHERE starts_with(d.datname, $1)`,
    [RUN_PREFIX],
  );
  const liveRuns = new Set(
    rows
      .filter(({ datname, connected }) => connected && datname.endsWith(TEMPLATE_SUFFIX))
      .map(({ datname }) => parseRunDatabase(datname)?.run),
  );
  const abandoned = rows
    .map(({ datname }) => ({ datname, run: parseRunDatabase(datname) }))
    .filter(
      ({ run }) =>
        run &&
        !liveRuns.has(run.run) &&
        nowSeconds - run.startedAtSeconds > ABANDONED_AFTER_SECONDS,
    )
    .map(({ datname }) => datname);
  await dropDatabases(admin, abandoned);
}

function migrate(databaseUrl: string) {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
}

async function createTemplate(adminUrl: string, template: string) {
  await withAdmin(adminUrl, (admin) =>
    admin.query(`CREATE DATABASE ${admin.escapeIdentifier(template)}`),
  );
  const templateUrl = urlForDatabase(adminUrl, template);
  await withAdmin(templateUrl, (client) =>
    client.query(readFileSync(new URL('./supabase-public-defaults.sql', import.meta.url), 'utf8')),
  );
  migrate(templateUrl);
}

async function cloneWorkerDatabases(adminUrl: string, template: string, workers: string[]) {
  await withAdmin(adminUrl, async (admin) => {
    for (const worker of workers) {
      await admin.query(
        `CREATE DATABASE ${admin.escapeIdentifier(worker)} TEMPLATE ${admin.escapeIdentifier(template)}`,
      );
    }
  });
}

export default async function setup(project: TestProject) {
  const configuredUrl = project.config.env.DATABASE_URL;
  if (!configuredUrl) throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  const adminUrl: string = configuredUrl;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const run = newRunName(nowSeconds);
  const template = `${run}${TEMPLATE_SUFFIX}`;
  const workerDatabases = Array.from(
    { length: project.config.maxWorkers },
    (_, index) => `${run}_w${index + 1}`,
  );
  const runDatabases = [template, ...workerDatabases];
  const liveRunMarker = new pg.Client({ connectionString: urlForDatabase(adminUrl, template) });

  async function disconnectAndDropRunDatabases() {
    await liveRunMarker.end().catch(() => undefined);
    await withAdmin(adminUrl, (admin) => dropDatabases(admin, runDatabases));
  }

  try {
    await withAdmin(adminUrl, (admin) => dropAbandonedRuns(admin, nowSeconds));
    await createTemplate(adminUrl, template);
    await cloneWorkerDatabases(adminUrl, template, workerDatabases);
    await liveRunMarker.connect();
  } catch (error) {
    await disconnectAndDropRunDatabases().catch(() => undefined);
    throw error;
  }

  project.provide(
    'workerDatabaseUrls',
    workerDatabases.map((database) => urlForDatabase(adminUrl, database)),
  );

  return disconnectAndDropRunDatabases;
}

declare module 'vitest' {
  export interface ProvidedContext {
    workerDatabaseUrls: string[];
  }
}
