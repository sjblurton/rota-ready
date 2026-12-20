import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { inject } from 'vitest';
import { seedBusyVenue } from '#src/dev-seed/seed-busy-venue.js';
import { createSeeder } from '#src/dev-seed/seeder/dev-seeder.js';
import { createDb } from '#src/lib/db.js';
import { databaseUrlOnServer, withClient } from './fresh-database.js';
import { startTestApp } from './test-app.js';

export const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };

const BUSY_VENUE_LOCK = 20_261_215;
const SESSIONS_CLOSED_POLL_MS = 50;
const SESSIONS_CLOSED_TIMEOUT_MS = 10_000;

function serverUrl() {
  return process.env.DATABASE_URL ?? '';
}

function withBusyVenueLock<T>(work: (admin: pg.Client) => Promise<T>) {
  return withClient(databaseUrlOnServer({ serverUrl: serverUrl(), database: 'postgres' }), async (admin) => {
    await admin.query('SELECT pg_advisory_lock($1)', [BUSY_VENUE_LOCK]);
    return work(admin);
  });
}

async function databaseExists(admin: pg.Client, database: string) {
  const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
  return rowCount === 1;
}

async function untilNoSessions(admin: pg.Client, database: string) {
  const deadline = performance.now() + SESSIONS_CLOSED_TIMEOUT_MS;
  for (;;) {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_stat_activity WHERE datname = $1', [database]);
    if (rowCount === 0) {
      return;
    }
    if (performance.now() > deadline) {
      throw new Error(`Sessions on ${database} did not close in time`);
    }
    await new Promise((resolve) => setTimeout(resolve, SESSIONS_CLOSED_POLL_MS));
  }
}

async function dropDatabase(admin: pg.Client, database: string) {
  await admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`);
}

type CloneArguments = { template: string; database: string };

async function clone(admin: pg.Client, { template, database }: CloneArguments) {
  await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(database)} TEMPLATE ${admin.escapeIdentifier(template)}`);
}

type SeedTemplateArguments = { template: string; building: string; today: string };

async function seedTemplate(admin: pg.Client, { template, building, today }: SeedTemplateArguments) {
  await dropDatabase(admin, building);
  await clone(admin, { template: `${inject('runName')}_pristine`, database: building });
  const db = createDb(databaseUrlOnServer({ serverUrl: serverUrl(), database: building }));
  try {
    await seedBusyVenue(createSeeder({ db, staffLinkKey: randomBytes(32) }), DEV_USER, today);
    await db.$disconnect();
    await untilNoSessions(admin, building);
    await admin.query(
      `ALTER DATABASE ${admin.escapeIdentifier(building)} RENAME TO ${admin.escapeIdentifier(template)}`,
    );
  } catch (error) {
    await db.$disconnect();
    await dropDatabase(admin, building);
    throw error;
  }
}

export async function startTestAppOnBusyVenue(
  today: string,
  { operatorEmails = [] }: { operatorEmails?: readonly string[] } = {},
) {
  const run = inject('runName');
  const date = today.replaceAll('-', '');
  const template = `${run}_seeded_${date}`;
  const database = `${run}_clone_${randomBytes(6).toString('hex')}`;

  function dropClone() {
    return withClient(databaseUrlOnServer({ serverUrl: serverUrl(), database: 'postgres' }), (admin) =>
      dropDatabase(admin, database),
    );
  }

  await withBusyVenueLock(async (admin) => {
    if (!(await databaseExists(admin, template))) {
      await seedTemplate(admin, { template, building: `${run}_building_${date}`, today });
    }
    await clone(admin, { template, database });
  });
  try {
    const app = await startTestApp({
      databaseUrl: databaseUrlOnServer({ serverUrl: serverUrl(), database }),
      operatorEmails,
    });
    async function close() {
      try {
        await app.close();
      } finally {
        await dropClone();
      }
    }
    return { ...app, close };
  } catch (error) {
    await dropClone();
    throw error;
  }
}
