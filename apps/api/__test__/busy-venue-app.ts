import { randomBytes } from 'node:crypto';
import type pg from 'pg';
import { inject } from 'vitest';
import { seedBusyVenue } from '#src/dev-seed/busy-venue.js';
import { createSeeder } from '#src/dev-seed/seeder.js';
import { createDb } from '#src/lib/db.js';
import { databaseUrlOnServer, withClient } from './fresh-database.js';
import { startTestApp } from './test-app.js';

export const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };

const BUSY_VENUE_LOCK = 20261215;
const SESSIONS_CLOSED_POLL_MS = 50;

function serverUrl() {
  return process.env.DATABASE_URL ?? '';
}

function withBusyVenueLock<T>(work: (admin: pg.Client) => Promise<T>) {
  return withClient(databaseUrlOnServer(serverUrl(), 'postgres'), async (admin) => {
    await admin.query('SELECT pg_advisory_lock($1)', [BUSY_VENUE_LOCK]);
    return work(admin);
  });
}

async function databaseExists(admin: pg.Client, database: string) {
  const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
  return rowCount === 1;
}

async function untilNoSessions(admin: pg.Client, database: string) {
  for (;;) {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_stat_activity WHERE datname = $1', [database]);
    if (rowCount === 0) return;
    await new Promise((resolve) => setTimeout(resolve, SESSIONS_CLOSED_POLL_MS));
  }
}

async function clone(admin: pg.Client, template: string, database: string) {
  await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(database)} TEMPLATE ${admin.escapeIdentifier(template)}`);
}

async function seedTemplate(admin: pg.Client, template: string, today: string) {
  await clone(admin, `${inject('runName')}_pristine`, template);
  const db = createDb(databaseUrlOnServer(serverUrl(), template));
  try {
    await seedBusyVenue(createSeeder({ db, staffLinkKey: randomBytes(32) }), DEV_USER, today);
  } catch (error) {
    await db.$disconnect();
    await admin.query(`DROP DATABASE ${admin.escapeIdentifier(template)} WITH (FORCE)`);
    throw error;
  }
  await db.$disconnect();
  await untilNoSessions(admin, template);
}

export async function startTestAppOnBusyVenue(today: string) {
  const run = inject('runName');
  const template = `${run}_seeded_${today.replaceAll('-', '')}`;
  const database = `${run}_clone_${randomBytes(6).toString('hex')}`;
  await withBusyVenueLock(async (admin) => {
    if (!(await databaseExists(admin, template))) await seedTemplate(admin, template, today);
    await clone(admin, template, database);
  });
  const app = await startTestApp({ databaseUrl: databaseUrlOnServer(serverUrl(), database) });
  app.setClock(`${today}T12:00:00.000Z`);
  async function close() {
    await app.close();
    await withClient(databaseUrlOnServer(serverUrl(), 'postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${admin.escapeIdentifier(database)} WITH (FORCE)`),
    );
  }
  return { ...app, close };
}
