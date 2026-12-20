import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { supabasePublicDefaults, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const ROTAS_PER_DEPARTMENT_MIGRATION = '20261202140000_rotas_per_department';
const VENUE = '11111111-1111-4111-8111-111111111111';
const BAR = '33333333-3333-4333-8333-333333333333';
const CHEF = '44444444-4444-4444-8444-444444444444';
const BARTENDER = '55555555-5555-4555-8555-555555555555';
const STAFF_MEMBER = '66666666-6666-4666-8666-666666666666';
const ROTA = '77777777-7777-4777-8777-777777777777';
const KITCHEN_SHIFT = '88888888-8888-4888-8888-888888888888';
const BAR_SHIFT = '99999999-9999-4999-8999-999999999999';

const migrationNames = readdirSync(MIGRATIONS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  .toSorted();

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

async function seedBarShiftOnMainsRota(client: pg.Client) {
  await client.query(`INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Crown', 'Europe/London')`, [VENUE]);
  const { rows } = await client.query<{ id: string }>('SELECT id FROM departments WHERE venue_id = $1', [VENUE]);
  const main = rows[0]?.id ?? '';
  await client.query(`INSERT INTO departments (id, venue_id, name, name_key) VALUES ($1, $2, 'Bar', 'bar')`, [
    BAR,
    VENUE,
  ]);
  await client.query(
    `INSERT INTO roles (id, venue_id, department_id, name, name_key) VALUES
       ($1, $3, $4, 'Chef', 'chef'),
       ($2, $3, $5, 'Bartender', 'bartender')`,
    [CHEF, BARTENDER, VENUE, main, BAR],
  );
  await client.query(
    `INSERT INTO staff_members (id, venue_id, name, usual_role_id, email) VALUES ($1, $2, 'Sam Jones', $3, 'sam@example.com')`,
    [STAFF_MEMBER, VENUE, CHEF],
  );
  await client.query(
    `INSERT INTO rotas (id, venue_id, department_id, week_start, status, published_at)
     VALUES ($1, $2, $3, '2026-01-05', 'published', '2026-01-04T12:00:00Z')`,
    [ROTA, VENUE, main],
  );
  await client.query(
    `INSERT INTO shifts (id, venue_id, rota_id, department_id, staff_member_id, starts_at, ends_at, role_id) VALUES
       ($1, $3, $4, $5, $7, '2026-01-05T09:00:00Z', '2026-01-05T17:00:00Z', $8),
       ($2, $3, $4, $6, $7, '2026-01-06T09:00:00Z', '2026-01-06T17:00:00Z', $9)`,
    [KITCHEN_SHIFT, BAR_SHIFT, VENUE, ROTA, main, BAR, STAFF_MEMBER, CHEF, BARTENDER],
  );
  return main;
}

allowSlowHooks();

describe('the Rotas per Department migration', () => {
  let templateDatabase: string;
  let database: string;
  let client: pg.Client;

  beforeAll(async () => {
    templateDatabase = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${templateDatabase}`));
    await withClient(databaseUrl(templateDatabase), (template) =>
      runMigrationsFromScratch(
        template,
        migrationNames.filter((name) => name < ROTAS_PER_DEPARTMENT_MIGRATION),
      ),
    );
  });

  afterAll(async () => {
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${templateDatabase} WITH (FORCE)`),
    );
  });

  beforeEach(async () => {
    database = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`CREATE DATABASE ${database} TEMPLATE ${templateDatabase}`),
    );
    client = new pg.Client({ connectionString: databaseUrl(database) });
    await client.connect();
  });

  afterEach(async () => {
    await client.end();
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  describe("when a Bar Shift sits on Main's Rota, as #275 left it", () => {
    let main: string;

    beforeEach(async () => {
      main = await seedBarShiftOnMainsRota(client);
      await runMigrations(
        client,
        migrationNames.filter((name) => name >= ROTAS_PER_DEPARTMENT_MIGRATION),
      );
    });

    async function rotaOfShift(shiftId: string) {
      const { rows } = await client.query<{ department_id: string; week_start: string; status: string }>(
        `SELECT r.department_id, to_char(r.week_start, 'YYYY-MM-DD') AS week_start, r.status
         FROM shifts s JOIN rotas r ON r.id = s.rota_id WHERE s.id = $1`,
        [shiftId],
      );
      return rows[0];
    }

    it("moves it to a Rota of Bar's for the same Week, Published like Main's", async () => {
      expect(await rotaOfShift(BAR_SHIFT)).toEqual({
        department_id: BAR,
        week_start: '2026-01-05',
        status: 'published',
      });
    });

    it("leaves the Kitchen Shift on Main's Rota", async () => {
      expect(await rotaOfShift(KITCHEN_SHIFT)).toEqual({
        department_id: main,
        week_start: '2026-01-05',
        status: 'published',
      });
    });

    describe('when the API from before this migration opens the Week', () => {
      beforeEach(async () => {
        await client.query(
          `INSERT INTO rotas (id, venue_id, week_start) VALUES (gen_random_uuid(), $1, '2026-01-05') ON CONFLICT DO NOTHING`,
          [VENUE],
        );
      });

      it("adds no second Rota for Main's Week", async () => {
        const { rows } = await client.query('SELECT 1 FROM rotas WHERE department_id = $1', [main]);
        expect(rows).toHaveLength(1);
      });
    });
  });
});
