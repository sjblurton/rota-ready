import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { supabasePublicDefaults, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const DEPARTMENT_HOURS_MIGRATION = '20261205120000_department_opening_hours';
const VALIDATE_DEPARTMENT_HOURS_MIGRATION = '20261205120100_validate_department_opening_hours';
const DROP_VENUE_CLOSE_DOWN_MIGRATION = '20261205130000_drop_venue_close_down';
const VENUE = '11111111-1111-4111-8111-111111111111';
const OTHER_VENUE = '22222222-2222-4222-8222-222222222222';
const KITCHEN = '33333333-3333-4333-8333-333333333333';
const BAR = '44444444-4444-4444-8444-444444444444';
const OTHER_MAIN = '55555555-5555-4555-8555-555555555555';

const migrationNames = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .toSorted();
const migrationsBefore = migrationNames.filter((name) => name < DEPARTMENT_HOURS_MIGRATION);
const hoursMigrations = [DEPARTMENT_HOURS_MIGRATION, VALIDATE_DEPARTMENT_HOURS_MIGRATION];
const dropMigrations = [DROP_VENUE_CLOSE_DOWN_MIGRATION];

function databaseUrl(database: string) {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.pathname = `/${database}`;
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

async function runMigrations(client: pg.Client, names: string[]) {
  for (const name of names) {
    await client.query(readFileSync(new URL(`${name}/migration.sql`, MIGRATIONS), 'utf8'));
  }
}

async function runMigrationsFromScratch(client: pg.Client, names: string[]) {
  await withSecurityBaselineLock(databaseUrl('postgres'), async () => {
    await client.query(supabasePublicDefaults);
    await runMigrations(
      client,
      names.filter((name) => name <= SECURITY_BASELINE_MIGRATION),
    );
  });
  await runMigrations(
    client,
    names.filter((name) => name > SECURITY_BASELINE_MIGRATION),
  );
}

async function seedVenuesWithHours(client: pg.Client) {
  await client.query(
    `INSERT INTO venues (id, name, time_zone, close_down_minutes) VALUES
       ($1, 'The Crown', 'Europe/London', 30),
       ($2, 'The Anchor', 'Europe/London', 45)`,
    [VENUE, OTHER_VENUE],
  );
  await client.query(`DELETE FROM departments`);
  await client.query(
    `INSERT INTO departments (id, venue_id, name, name_key, created_at) VALUES
       ($1, $4, 'Kitchen', 'kitchen', '2026-01-01T00:00:00Z'),
       ($2, $4, 'Bar', 'bar', '2026-02-01T00:00:00Z'),
       ($3, $5, 'Main', 'main', '2026-01-01T00:00:00Z')`,
    [KITCHEN, BAR, OTHER_MAIN, VENUE, OTHER_VENUE],
  );
  await client.query(
    `INSERT INTO opening_periods (id, venue_id, weekday, opens_at, closes_at) VALUES
       (gen_random_uuid(), $1, 1, '12:00', '15:00'),
       (gen_random_uuid(), $2, 1, '09:00', '17:00')`,
    [VENUE, OTHER_VENUE],
  );
}

allowSlowHooks();

describe('the Department Opening Hours migration', () => {
  let database: string;
  let client: pg.Client;

  beforeEach(async () => {
    database = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${database}`));
    client = new pg.Client({ connectionString: databaseUrl(database) });
    await client.connect();
    await runMigrationsFromScratch(client, migrationsBefore);
  });

  afterEach(async () => {
    await client.end();
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  async function closeDownOf(departmentId: string) {
    const { rows } = await client.query<{ close_down_minutes: number }>(
      'SELECT close_down_minutes FROM departments WHERE id = $1',
      [departmentId],
    );
    return rows[0]?.close_down_minutes;
  }

  async function periodsOf(departmentId: string) {
    const { rows } = await client.query<{ weekday: number; opens_at: string; closes_at: string }>(
      'SELECT weekday, opens_at, closes_at FROM opening_periods WHERE department_id = $1 ORDER BY opens_at',
      [departmentId],
    );
    return rows;
  }

  describe('when a Venue with two Departments and Opening Hours is migrated', () => {
    beforeEach(async () => {
      await seedVenuesWithHours(client);
      await runMigrations(client, hoursMigrations);
    });

    it("gives each Department the Venue's Close-down Time", async () => {
      expect([await closeDownOf(KITCHEN), await closeDownOf(BAR), await closeDownOf(OTHER_MAIN)]).toEqual([30, 30, 45]);
    });

    it("gives each Department the Venue's Opening Hours", async () => {
      const lunch = [{ weekday: 1, opens_at: '12:00:00', closes_at: '15:00:00' }];
      expect([await periodsOf(KITCHEN), await periodsOf(BAR)]).toEqual([lunch, lunch]);
    });

    it("keeps the other venue's Opening Hours to its own Department", async () => {
      expect(await periodsOf(OTHER_MAIN)).toEqual([{ weekday: 1, opens_at: '09:00:00', closes_at: '17:00:00' }]);
    });

    it('makes the Department required on opening periods', async () => {
      const { rows } = await client.query<{ is_nullable: string }>(
        `SELECT is_nullable FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'opening_periods' AND column_name = 'department_id'`,
      );
      expect(rows).toEqual([{ is_nullable: 'NO' }]);
    });

    describe('when the API from before Department hours adds an opening period to the Venue', () => {
      beforeEach(async () => {
        await client.query(
          `INSERT INTO opening_periods (id, venue_id, weekday, opens_at, closes_at)
           VALUES (gen_random_uuid(), $1, 2, '18:00', '23:00')`,
          [VENUE],
        );
      });

      it('puts it in the first Department', async () => {
        expect((await periodsOf(KITCHEN)).map(({ weekday }) => weekday)).toEqual([1, 2]);
      });
    });

    describe("when the Venue's old Close-down Time is then dropped", () => {
      beforeEach(async () => {
        await runMigrations(client, dropMigrations);
      });

      it('removes the Close-down Time column from venues', async () => {
        const { rows } = await client.query(
          `SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'venues' AND column_name = 'close_down_minutes'`,
        );
        expect(rows).toEqual([]);
      });

      it("keeps each Department's Close-down Time", async () => {
        expect([await closeDownOf(KITCHEN), await closeDownOf(BAR), await closeDownOf(OTHER_MAIN)]).toEqual([
          30, 30, 45,
        ]);
      });

      it('refuses an opening period without a Department', async () => {
        await expect(
          client.query(
            `INSERT INTO opening_periods (id, venue_id, weekday, opens_at, closes_at)
             VALUES (gen_random_uuid(), $1, 2, '18:00', '23:00')`,
            [VENUE],
          ),
        ).rejects.toThrow(/department_id/);
      });
    });
  });
});
