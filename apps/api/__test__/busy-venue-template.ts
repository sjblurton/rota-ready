import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { seedBusyVenue } from '#src/dev-seed/seed-busy-venue.js';
import { createSeeder } from '#src/dev-seed/seeder/dev-seeder.js';
import { createDb } from '#src/lib/db.js';
import { databaseUrlOnServer, withClient } from './fresh-database.js';

export const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };

const BUSY_VENUE_LOCK = 20_261_215;
const SESSIONS_CLOSED_POLL_MS = 50;
const SESSIONS_CLOSED_TIMEOUT_MS = 10_000;

const SEEDING_LOCK_BASE = 1_000_000_000_000;

function withLock<T>(serverUrl: string, key: number, work: (admin: pg.Client) => Promise<T>) {
  return withClient(databaseUrlOnServer({ serverUrl, database: 'postgres' }), async (admin) => {
    await admin.query('SELECT pg_advisory_lock($1)', [key]);
    return work(admin);
  });
}

function withCloneLock<T>(serverUrl: string, work: (admin: pg.Client) => Promise<T>) {
  return withLock(serverUrl, BUSY_VENUE_LOCK, work);
}

function withSeedingLock<T>(serverUrl: string, today: string, work: (admin: pg.Client) => Promise<T>) {
  return withLock(serverUrl, SEEDING_LOCK_BASE + Number(today.replaceAll('-', '')), work);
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

type SeedTemplateArguments = { serverUrl: string; run: string; template: string; building: string; today: string };

async function seedTemplate(admin: pg.Client, { serverUrl, run, template, building, today }: SeedTemplateArguments) {
  await withCloneLock(serverUrl, async (cloneAdmin) => {
    await dropDatabase(cloneAdmin, building);
    await clone(cloneAdmin, { template: `${run}_pristine`, database: building });
  });
  const db = createDb(databaseUrlOnServer({ serverUrl, database: building }));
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

type BusyVenueTemplateArguments = { serverUrl: string; run: string; today: string };

export async function ensureBusyVenueTemplate({ serverUrl, run, today }: BusyVenueTemplateArguments) {
  const date = today.replaceAll('-', '');
  const template = `${run}_seeded_${date}`;
  await withSeedingLock(serverUrl, today, async (admin) => {
    if (await databaseExists(admin, template)) {
      return;
    }
    await seedTemplate(admin, { serverUrl, run, template, building: `${run}_building_${date}`, today });
  });
  return template;
}

type CloneBusyVenueArguments = BusyVenueTemplateArguments & { database: string };

export async function cloneBusyVenueTemplate({ database, ...arguments_ }: CloneBusyVenueArguments) {
  const template = await ensureBusyVenueTemplate(arguments_);
  await withCloneLock(arguments_.serverUrl, (admin) => clone(admin, { template, database }));
}
