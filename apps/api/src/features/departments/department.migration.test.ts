import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const MIGRATIONS = new URL('../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const SECURITY_BASELINE_LOCK = 20261117;
const FIRST_DEPARTMENTS_MIGRATION = '20261202120000_departments';
const VENUE = '11111111-1111-4111-8111-111111111111';
const OTHER_VENUE = '22222222-2222-4222-8222-222222222222';
const BAR = '33333333-3333-4333-8333-333333333333';
const ARCHIVED_ROLE = '44444444-4444-4444-8444-444444444444';
const OTHER_VENUE_ROLE = '55555555-5555-4555-8555-555555555555';
const STAFF_MEMBER = '66666666-6666-4666-8666-666666666666';
const ROTA = '77777777-7777-4777-8777-777777777777';

const migrationNames = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .sort();
const migrationsBefore = migrationNames.filter((name) => name < FIRST_DEPARTMENTS_MIGRATION);
const departmentMigrations = migrationNames.filter((name) => name >= FIRST_DEPARTMENTS_MIGRATION);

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
  await withClient(databaseUrl('postgres'), async (admin) => {
    await admin.query('SELECT pg_advisory_lock($1)', [SECURITY_BASELINE_LOCK]);
    await client.query(readFileSync(new URL('../../../test/supabase-public-defaults.sql', import.meta.url), 'utf8'));
    await runMigrations(client, names.filter((name) => name <= SECURITY_BASELINE_MIGRATION));
  });
  await runMigrations(client, names.filter((name) => name > SECURITY_BASELINE_MIGRATION));
}

async function seedVenueWithRotasShiftsAndArchivedRoles(client: pg.Client) {
  await client.query(
    `INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Crown', 'Europe/London'), ($2, 'The Anchor', 'Europe/London')`,
    [VENUE, OTHER_VENUE],
  );
  await client.query(
    `INSERT INTO roles (id, venue_id, name, name_key, archived_at) VALUES
       ($1, $3, 'Bar', 'bar', NULL),
       ($2, $3, 'Pot Wash', 'pot wash', '2026-01-01T00:00:00Z'),
       ($4, $5, 'Floor', 'floor', NULL)`,
    [BAR, ARCHIVED_ROLE, VENUE, OTHER_VENUE_ROLE, OTHER_VENUE],
  );
  await client.query(
    `INSERT INTO staff_members (id, venue_id, name, usual_role_id, email) VALUES ($1, $2, 'Sam Jones', $3, 'sam@example.com')`,
    [STAFF_MEMBER, VENUE, BAR],
  );
  await client.query(
    `INSERT INTO rotas (id, venue_id, week_start, status, published_at) VALUES
       ($1, $2, '2026-01-05', 'published', '2026-01-04T12:00:00Z'),
       (gen_random_uuid(), $2, '2026-01-12', 'draft', NULL)`,
    [ROTA, VENUE],
  );
  await client.query(
    `INSERT INTO shifts (id, venue_id, rota_id, staff_member_id, starts_at, ends_at, role_id) VALUES
       (gen_random_uuid(), $1, $2, $3, '2026-01-05T09:00:00Z', '2026-01-05T17:00:00Z', $4),
       (gen_random_uuid(), $1, $2, $3, '2026-01-06T09:00:00Z', '2026-01-06T17:00:00Z', $5)`,
    [VENUE, ROTA, STAFF_MEMBER, BAR, ARCHIVED_ROLE],
  );
}

describe('the Departments migrations', () => {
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
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`));
  });

  async function departmentsOf(venueId: string) {
    const { rows } = await client.query<{ id: string; name: string }>(
      'SELECT id, name FROM departments WHERE venue_id = $1',
      [venueId],
    );
    return rows;
  }

  async function departmentIdsIn(table: 'roles' | 'rotas' | 'shifts', venueId: string) {
    const { rows } = await client.query<{ department_id: string | null }>(
      `SELECT department_id FROM ${table} WHERE venue_id = $1`,
      [venueId],
    );
    return rows.map(({ department_id }) => department_id);
  }

  describe('when a Venue with Rotas, Shifts and an archived Role is migrated', () => {
    let main: { id: string; name: string };

    beforeEach(async () => {
      await seedVenueWithRotasShiftsAndArchivedRoles(client);
      await runMigrations(client, departmentMigrations);
      [main] = (await departmentsOf(VENUE)) as [{ id: string; name: string }];
    });

    it('gives the Venue one Department, called Main', async () => {
      expect(await departmentsOf(VENUE)).toEqual([{ id: expect.any(String), name: 'Main' }]);
    });

    it('puts every Role in Main, archived ones included', async () => {
      expect(await departmentIdsIn('roles', VENUE)).toEqual([main.id, main.id]);
    });

    it('puts every Rota in Main', async () => {
      expect(await departmentIdsIn('rotas', VENUE)).toEqual([main.id, main.id]);
    });

    it('puts every Shift in Main, those of an archived Role included', async () => {
      expect(await departmentIdsIn('shifts', VENUE)).toEqual([main.id, main.id]);
    });

    it("gives the other Venue its own Main, holding only its own Roles", async () => {
      const [otherMain] = await departmentsOf(OTHER_VENUE);
      expect([otherMain?.name, await departmentIdsIn('roles', OTHER_VENUE)]).toEqual(['Main', [otherMain?.id]]);
    });

    it('makes the Department required on Roles, Rotas and Shifts', async () => {
      const { rows } = await client.query<{ table_name: string; is_nullable: string }>(
        `SELECT table_name, is_nullable FROM information_schema.columns
         WHERE column_name = 'department_id' AND table_schema = 'public'
           AND table_name IN ('roles', 'rotas', 'shifts') ORDER BY table_name`,
      );
      expect(rows).toEqual([
        { table_name: 'roles', is_nullable: 'NO' },
        { table_name: 'rotas', is_nullable: 'NO' },
        { table_name: 'shifts', is_nullable: 'NO' },
      ]);
    });

    describe('when the API from before Departments adds a Venue, a Role, a Rota and a Shift', () => {
      const NEW_VENUE = '88888888-8888-4888-8888-888888888888';
      const NEW_ROLE = '99999999-9999-4999-8999-999999999999';
      const NEW_ROTA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

      beforeEach(async () => {
        await client.query(`INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Bell', 'Europe/London')`, [
          NEW_VENUE,
        ]);
        await client.query(
          `INSERT INTO roles (id, venue_id, name, name_key) VALUES ($1, $2, 'Chef', 'chef')`,
          [NEW_ROLE, NEW_VENUE],
        );
        await client.query(`INSERT INTO rotas (id, venue_id, week_start) VALUES ($1, $2, '2026-01-05')`, [
          NEW_ROTA,
          NEW_VENUE,
        ]);
        await client.query(
          `INSERT INTO shifts (id, venue_id, rota_id, staff_member_id, starts_at, ends_at, role_id)
           VALUES (gen_random_uuid(), $1, $2, $3, '2026-01-07T09:00:00Z', '2026-01-07T17:00:00Z', $4)`,
          [VENUE, ROTA, STAFF_MEMBER, ARCHIVED_ROLE],
        );
      });

      it('starts the new Venue with Main', async () => {
        expect(await departmentsOf(NEW_VENUE)).toEqual([{ id: expect.any(String), name: 'Main' }]);
      });

      it("puts the new Role and Rota in the Venue's Main", async () => {
        const [newMain] = await departmentsOf(NEW_VENUE);
        expect([
          ...(await departmentIdsIn('roles', NEW_VENUE)),
          ...(await departmentIdsIn('rotas', NEW_VENUE)),
        ]).toEqual([newMain?.id, newMain?.id]);
      });

      it("puts the new Shift in its Role's Department", async () => {
        expect(await departmentIdsIn('shifts', VENUE)).toEqual([main.id, main.id, main.id]);
      });
    });
  });
});
