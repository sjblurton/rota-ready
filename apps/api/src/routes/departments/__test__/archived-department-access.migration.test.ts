import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { supabasePublicDefaults, withClient, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const ACCESS_MIGRATION = '20270101130000_end_access_to_archived_departments';
const VENUE = '11111111-1111-4111-8111-111111111111';
const MANAGER = '55555555-5555-4555-8555-555555555555';

const migrationNames = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .toSorted();

function databaseUrl(database: string) {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.pathname = `/${database}`;
  return url.href;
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

allowSlowHooks();

describe('the migration that ends access to archived Departments', () => {
  let database: string;
  let client: pg.Client;

  beforeAll(async () => {
    database = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${database}`));
    client = new pg.Client({ connectionString: databaseUrl(database) });
    await client.connect();
    await runMigrationsFromScratch(
      client,
      migrationNames.filter((name) => name < ACCESS_MIGRATION),
    );
  });

  afterAll(async () => {
    await client.end();
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  describe('when a Manager has access to an archived Department and an active one', () => {
    let kept: { name: string }[];

    beforeEach(async () => {
      await client.query('TRUNCATE venues, users CASCADE');
      await client.query(`INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Crown', 'Europe/London')`, [VENUE]);
      await client.query(
        `INSERT INTO departments (id, venue_id, name, name_key, archived_at)
         VALUES (gen_random_uuid(), $1, 'Bar', 'bar', '2026-11-20T10:00:00Z')`,
        [VENUE],
      );
      await client.query(
        `INSERT INTO departments (id, venue_id, name, name_key) VALUES (gen_random_uuid(), $1, 'Kitchen', 'kitchen')`,
        [VENUE],
      );
      await client.query(`INSERT INTO users (id, email) VALUES ($1, 'sam@example.com')`, [MANAGER]);
      await client.query(
        `INSERT INTO department_access (user_id, department_id, level)
         SELECT $1, id, 'edit' FROM departments WHERE venue_id = $2 AND name IN ('Bar', 'Kitchen')`,
        [MANAGER, VENUE],
      );
      await runMigrations(client, [ACCESS_MIGRATION]);
      kept = (
        await client.query<{ name: string }>(
          'SELECT d.name FROM department_access a JOIN departments d ON d.id = a.department_id',
        )
      ).rows;
    });

    it('keeps only the access to the active one', () => {
      expect(kept).toEqual([{ name: 'Kitchen' }]);
    });
  });
});
