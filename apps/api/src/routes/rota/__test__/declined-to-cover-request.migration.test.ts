import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { supabasePublicDefaults, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const COVER_MIGRATION = '20261224150000_declined_shifts_become_cover_requests';
const VENUE = '11111111-1111-4111-8111-111111111111';
const CHEF = '44444444-4444-4444-8444-444444444444';
const SAM = '66666666-6666-4666-8666-666666666661';
const ANSWERED = new Date('2026-11-20T10:00:00.123Z');
const EARLIER = new Date('2026-11-18T09:00:00.000Z');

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
  declineReason?: string;
  respondedAt?: Date | null;
  coverAskedAt?: Date;
  coverReason?: string;
  notifiedHour?: number;
  deleted?: boolean;
}

const SHIFTS = {
  'declined with a reason': { response: 'declined', declineReason: 'Dentist', respondedAt: ANSWERED },
  'declined with no reason': { response: 'declined', respondedAt: ANSWERED },
  'declined, then changed and not sent': {
    response: 'declined',
    declineReason: 'Wedding',
    respondedAt: ANSWERED,
    notifiedHour: 8,
  },
  'declined, then deleted': { response: 'declined', respondedAt: ANSWERED, deleted: true },
  'declined again over an old request': {
    response: 'declined',
    declineReason: 'Flu',
    respondedAt: ANSWERED,
    coverAskedAt: EARLIER,
    coverReason: 'Holiday',
  },
  'declined with no answer time': { response: 'declined', declineReason: 'Exam', respondedAt: null },
  'declined, then sent again': { response: 'pending', respondedAt: null },
  'already asked for cover': {
    response: 'confirmed',
    respondedAt: ANSWERED,
    coverAskedAt: ANSWERED,
    coverReason: 'Exam',
  },
  Seen: { response: 'confirmed', respondedAt: ANSWERED },
} satisfies Record<string, SeededShift>;

type Name = keyof typeof SHIFTS;

type Row = Record<string, unknown> & {
  id: string;
  response: string;
  responded_at: Date | null;
  cover_asked_at: Date | null;
  cover_reason: string | null;
  decline_reason: string | null;
};

const ANSWER_COLUMNS = new Set(['response', 'responded_at', 'cover_asked_at', 'cover_reason']);

function untouchedColumnsOf(row: Row) {
  return Object.fromEntries(Object.entries(row).filter(([column]) => !ANSWER_COLUMNS.has(column)));
}

allowSlowHooks();

describe('the migration that turns Declined Shifts into Cover Requests', () => {
  let database: string;
  let client: pg.Client;
  const ids = {} as Record<Name, string>;
  let before: Row[];
  let after: Row[];

  const rowsOfShifts = async () => (await client.query<Row>('SELECT * FROM shifts ORDER BY id')).rows;
  const rowOf = (rows: Row[], name: Name) => rows.find(({ id }) => id === ids[name]) as Row;
  const answerOf = (name: Name) => {
    const { response, responded_at, cover_asked_at, cover_reason } = rowOf(after, name);
    return { response, responded_at, cover_asked_at, cover_reason };
  };

  beforeAll(async () => {
    database = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${database}`));
    client = new pg.Client({ connectionString: databaseUrl(database) });
    await client.connect();
    await runMigrationsFromScratch(
      client,
      migrationNames.filter((name) => name < COVER_MIGRATION),
    );
  });

  afterAll(async () => {
    await client.end();
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  beforeEach(async () => {
    await client.query('TRUNCATE venues CASCADE');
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
           response, decline_reason, responded_at, cover_asked_at, cover_reason, deleted_at,
           notified_staff_member_id, notified_starts_at, notified_ends_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, '2026-11-23T09:00:00Z', '2026-11-23T17:00:00Z', $5,
           $6, $7, $8, $9, $10, $11, $4, $12, '2026-11-23T17:00:00Z') RETURNING id`,
        [
          VENUE,
          rota.rows[0]?.id,
          department,
          SAM,
          CHEF,
          shift.response,
          shift.declineReason ?? null,
          shift.respondedAt ?? null,
          shift.coverAskedAt ?? null,
          shift.coverReason ?? null,
          shift.deleted ? '2026-11-21T10:00:00Z' : null,
          `2026-11-23T${String(shift.notifiedHour ?? 9).padStart(2, '0')}:00:00Z`,
        ],
      );
      ids[name] = rows[0]?.id as string;
    }
    before = await rowsOfShifts();
    await runMigrations(client, [COVER_MIGRATION]);
    after = await rowsOfShifts();
  });

  describe('when the Shifts were answered before the migration', () => {
    it.each<[Name, string | null]>([
      ['declined with a reason', 'Dentist'],
      ['declined with no reason', null],
      ['declined, then changed and not sent', 'Wedding'],
      ['declined, then deleted', null],
      ['declined again over an old request', 'Flu'],
    ])('leaves the Shift %s Seen, with an open request made when they answered', (name, reason) => {
      expect(answerOf(name)).toEqual({
        response: 'confirmed',
        responded_at: ANSWERED,
        cover_asked_at: ANSWERED,
        cover_reason: reason,
      });
    });

    it('gives a Declined Shift with no answer time the same time for both, so its request is open', () => {
      const { responded_at, cover_asked_at } = answerOf('declined with no answer time');
      expect([responded_at, cover_asked_at]).toEqual([expect.any(Date), responded_at]);
    });

    it('changes only the four answer columns, so no Shift looks changed or unsent', () => {
      expect(after.map(untouchedColumnsOf)).toEqual(before.map(untouchedColumnsOf));
    });

    it.each<Name>(['declined, then sent again', 'already asked for cover', 'Seen'])(
      'leaves the Shift %s as it was',
      (name) => {
        expect(rowOf(after, name)).toEqual(rowOf(before, name));
      },
    );
  });
});
