import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { supabasePublicDefaults, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const DROP_MIGRATION = '20261224170000_drop_shift_decline_reason';
const VENUE = '11111111-1111-4111-8111-111111111111';
const CHEF = '44444444-4444-4444-8444-444444444444';
const SAM = '66666666-6666-4666-8666-666666666661';
const ANSWERED = new Date('2026-11-20T10:00:00.123Z');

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

interface SeededShift {
  response: 'pending' | 'confirmed' | 'declined';
  declineReason: string;
  respondedAt: Date | null;
}

const SHIFTS = {
  'Declined by a rolled-back API': { response: 'declined', declineReason: 'Dentist', respondedAt: ANSWERED },
  'Seen with a Decline Reason left over': { response: 'confirmed', declineReason: 'Wedding', respondedAt: ANSWERED },
  'Not seen with a Decline Reason left over': { response: 'pending', declineReason: 'Flu', respondedAt: null },
} satisfies Record<string, SeededShift>;

type Name = keyof typeof SHIFTS;

type Row = Record<string, unknown> & { id: string };

allowSlowHooks();

describe('the migration that drops the Decline Reason', () => {
  let database: string;
  let client: pg.Client;
  const ids = {} as Record<Name, string>;
  let before: Row[];
  let after: Row[];

  const rowsOfShifts = async () => (await client.query<Row>('SELECT * FROM shifts ORDER BY id')).rows;
  const rowOf = (rows: Row[], name: Name) => rows.find(({ id }) => id === ids[name]) as Row;
  const withoutDeclineReason = (row: Row) =>
    Object.fromEntries(Object.entries(row).filter(([column]) => column !== 'decline_reason'));

  beforeAll(async () => {
    database = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${database}`));
    client = new pg.Client({ connectionString: databaseUrl(database) });
    await client.connect();
    await runMigrationsFromScratch(
      client,
      migrationNames.filter((name) => name < DROP_MIGRATION),
    );
    await client.query(`INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Crown', 'Europe/London')`, [VENUE]);
    const department = (await client.query<{ id: string }>('SELECT id FROM departments WHERE venue_id = $1', [VENUE]))
      .rows[0]?.id as string;
    await client.query(
      `INSERT INTO roles (id, venue_id, department_id, name, name_key) VALUES ($1, $2, $3, 'Chef', 'chef')`,
      [CHEF, VENUE, department],
    );
    await client.query(
      `INSERT INTO staff_members (id, venue_id, name, usual_role_id, email)
       VALUES ($1, $2, 'Sam Jones', $3, 'sam@example.com')`,
      [SAM, VENUE, CHEF],
    );
    const rota = await client.query<{ id: string }>(
      `INSERT INTO rotas (id, venue_id, department_id, week_start, status, published_at)
       VALUES (gen_random_uuid(), $1, $2, '2026-11-23', 'published', '2026-11-20T09:00:00Z') RETURNING id`,
      [VENUE, department],
    );
    for (const [name, shift] of Object.entries(SHIFTS) as [Name, SeededShift][]) {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO shifts (id, venue_id, rota_id, department_id, staff_member_id, starts_at, ends_at, role_id,
           response, decline_reason, responded_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, '2026-11-23T09:00:00Z', '2026-11-23T17:00:00Z', $5,
           $6, $7, $8) RETURNING id`,
        [VENUE, rota.rows[0]?.id, department, SAM, CHEF, shift.response, shift.declineReason, shift.respondedAt],
      );
      ids[name] = rows[0]?.id as string;
    }
    before = await rowsOfShifts();
    await runMigrations(client, [DROP_MIGRATION]);
    after = await rowsOfShifts();
  });

  afterAll(async () => {
    await client.end();
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  describe('when a Shift was Declined after the earlier migration ran', () => {
    it('leaves it Seen, with an open request that keeps the reason', () => {
      expect(rowOf(after, 'Declined by a rolled-back API')).toMatchObject({
        response: 'confirmed',
        responded_at: ANSWERED,
        cover_asked_at: ANSWERED,
        cover_reason: 'Dentist',
      });
    });
  });

  describe('when other Shifts still held a Decline Reason', () => {
    it.each<Name>(['Seen with a Decline Reason left over', 'Not seen with a Decline Reason left over'])(
      'changes nothing else on the Shift %s',
      (name) => {
        expect(rowOf(after, name)).toEqual(withoutDeclineReason(rowOf(before, name)));
      },
    );
  });

  describe('when the migration has run', () => {
    it('leaves no Decline Reason column', () => {
      expect(after.flatMap((row) => Object.keys(row))).not.toContain('decline_reason');
    });
  });
});
