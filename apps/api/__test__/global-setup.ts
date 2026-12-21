import { randomBytes } from 'node:crypto';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { ensureBusyVenueTemplate } from './busy-venue-template.js';
import { migrateFreshDatabase } from './fresh-database.js';

const RUN_PREFIX = 'rota_ready_test_run_';
const TEMPLATE_SUFFIX = '_template';
const PRISTINE_SUFFIX = '_pristine';
const COMMON_TEST_TODAY = '2026-01-07';
const ABANDONED_AFTER_SECONDS = 60 * 60;

function newRunName(startedAtSeconds: number) {
  return `${RUN_PREFIX}${startedAtSeconds}_${randomBytes(4).toString('hex')}`;
}

function parseRunDatabase(database: string) {
  const match = new RegExp(`^(${RUN_PREFIX}(\\d+)_[0-9a-f]{8})_`).exec(database);
  if (!match) {
    return null;
  }
  return { run: match[1], startedAtSeconds: Number(match[2]) };
}

type UrlForDatabaseArguments = { serverUrl: string; database: string };

function urlForDatabase({ serverUrl, database }: UrlForDatabaseArguments) {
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
  if (failure) {
    throw failure.reason;
  }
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
    .filter(({ run }) => run && !liveRuns.has(run.run) && nowSeconds - run.startedAtSeconds > ABANDONED_AFTER_SECONDS)
    .map(({ datname }) => datname);
  await dropDatabases(admin, abandoned);
}

type CreateTemplateArguments = { adminUrl: string; template: string };

async function createTemplate({ adminUrl, template }: CreateTemplateArguments) {
  await withAdmin(adminUrl, (admin) => admin.query(`CREATE DATABASE ${admin.escapeIdentifier(template)}`));
  await migrateFreshDatabase(urlForDatabase({ serverUrl: adminUrl, database: template }));
}

type CreatePristineArguments = { adminUrl: string; template: string; pristine: string };

async function createPristine({ adminUrl, template, pristine }: CreatePristineArguments) {
  await withAdmin(adminUrl, (admin) =>
    admin.query(`CREATE DATABASE ${admin.escapeIdentifier(pristine)} TEMPLATE ${admin.escapeIdentifier(template)}`),
  );
}

async function databasesOfRun(admin: pg.Client, run: string) {
  const { rows } = await admin.query<{ datname: string }>(
    'SELECT datname FROM pg_database WHERE starts_with(datname, $1)',
    [`${run}_`],
  );
  return rows.map(({ datname }) => datname);
}

type CloneWorkerDatabasesArguments = { adminUrl: string; template: string; workers: string[] };

async function cloneWorkerDatabases({ adminUrl, template, workers }: CloneWorkerDatabasesArguments) {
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
  if (!configuredUrl) {
    throw new Error('DATABASE_URL is not set (copy .env.example to .env)');
  }
  const adminUrl: string = configuredUrl;
  const nowSeconds = Math.floor(Date.now() / 1000);
  const run = newRunName(nowSeconds);
  const template = `${run}${TEMPLATE_SUFFIX}`;
  const workerDatabases = Array.from({ length: project.config.maxWorkers }, (_, index) => `${run}_w${index + 1}`);
  const pristine = `${run}${PRISTINE_SUFFIX}`;
  const liveRunMarker = new pg.Client({
    connectionString: urlForDatabase({ serverUrl: adminUrl, database: template }),
  });

  async function disconnectAndDropRunDatabases() {
    await liveRunMarker.end().catch(() => undefined);
    await withAdmin(adminUrl, async (admin) => dropDatabases(admin, await databasesOfRun(admin, run)));
  }

  try {
    await withAdmin(adminUrl, (admin) => dropAbandonedRuns(admin, nowSeconds));
    await createTemplate({ adminUrl, template });
    await createPristine({ adminUrl, template, pristine });
    await cloneWorkerDatabases({ adminUrl, template, workers: workerDatabases });
    await ensureBusyVenueTemplate({ serverUrl: adminUrl, run, today: COMMON_TEST_TODAY });
    await liveRunMarker.connect();
  } catch (error) {
    await disconnectAndDropRunDatabases().catch(() => undefined);
    throw error;
  }

  project.provide('runName', run);
  project.provide(
    'workerDatabaseUrls',
    workerDatabases.map((database) => urlForDatabase({ serverUrl: adminUrl, database })),
  );

  return disconnectAndDropRunDatabases;
}

declare module 'vitest' {
  export interface ProvidedContext {
    workerDatabaseUrls: string[];
    runName: string;
  }
}
