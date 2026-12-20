import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { supabasePublicDefaults, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const RESET_MIGRATION = '20261219100000_settle_unsent_changes_and_reset_answers';
const VENUE = '11111111-1111-4111-8111-111111111111';
const CHEF = '44444444-4444-4444-8444-444444444444';
const SAM = '66666666-6666-4666-8666-666666666661';
const JO = '66666666-6666-4666-8666-666666666662';
const NINE = '2026-11-23T09:00:00Z';
const FIVE = '2026-11-23T17:00:00Z';
const TEN = '2026-11-23T10:00:00Z';
const SIX = '2026-11-23T18:00:00Z';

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

interface OldShift {
  staff?: string;
  startsAt?: string;
  endsAt?: string;
  untilClose?: boolean;
  notified: { staff: string; startsAt: string; endsAt: string; untilClose?: boolean } | null;
  deleted?: boolean;
  rota?: 'published' | 'draft';
}

allowSlowHooks();

describe('the migration that resets answers to changes that were never sent', () => {
  let templateDatabase: string;
  let database: string;
  let client: pg.Client;
  let department: string;
  let rotas: Record<'published' | 'draft', string>;

  async function seedShift(name: string, shift: OldShift) {
    const { notified } = shift;
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO shifts (id, venue_id, rota_id, department_id, staff_member_id, starts_at, ends_at, until_close,
         role_id, response, decline_reason, responded_at, deleted_at,
         notified_staff_member_id, notified_starts_at, notified_ends_at, notified_until_close)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, 'declined', 'Dentist', '2026-11-20T10:00:00Z',
         $9, $10, $11, $12, $13) RETURNING id`,
      [
        VENUE,
        rotas[shift.rota ?? 'published'],
        department,
        shift.staff ?? SAM,
        shift.startsAt ?? NINE,
        shift.endsAt ?? FIVE,
        shift.untilClose ?? false,
        CHEF,
        shift.deleted ? '2026-11-21T10:00:00Z' : null,
        notified?.staff ?? null,
        notified?.startsAt ?? null,
        notified?.endsAt ?? null,
        notified?.untilClose ?? false,
      ],
    );
    return { name, id: rows[0]?.id ?? '' };
  }

  async function answerOf(id: string) {
    const { rows } = await client.query<{ response: string; decline_reason: string | null; responded_at: Date | null }>(
      'SELECT response, decline_reason, responded_at FROM shifts WHERE id = $1',
      [id],
    );
    return rows[0];
  }

  beforeAll(async () => {
    templateDatabase = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${templateDatabase}`));
    await withClient(databaseUrl(templateDatabase), (template) =>
      runMigrationsFromScratch(
        template,
        migrationNames.filter((name) => name < RESET_MIGRATION),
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
    await client.query(`INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Crown', 'Europe/London')`, [VENUE]);
    department = (await client.query<{ id: string }>('SELECT id FROM departments WHERE venue_id = $1', [VENUE])).rows[0]
      ?.id as string;
    await client.query(
      `INSERT INTO roles (id, venue_id, department_id, name, name_key) VALUES ($1, $2, $3, 'Chef', 'chef')`,
      [CHEF, VENUE, department],
    );
    await client.query(
      `INSERT INTO staff_members (id, venue_id, name, usual_role_id, email) VALUES
         ($1, $3, 'Sam Jones', $4, 'sam@example.com'), ($2, $3, 'Jo Bloggs', $4, 'jo@example.com')`,
      [SAM, JO, VENUE, CHEF],
    );
    const published = await client.query<{ id: string }>(
      `INSERT INTO rotas (id, venue_id, department_id, week_start, status, published_at)
       VALUES (gen_random_uuid(), $1, $2, '2026-11-23', 'published', '2026-11-20T09:00:00Z') RETURNING id`,
      [VENUE, department],
    );
    const draft = await client.query<{ id: string }>(
      `INSERT INTO rotas (id, venue_id, department_id, week_start) VALUES (gen_random_uuid(), $1, $2, '2026-11-30')
       RETURNING id`,
      [VENUE, department],
    );
    rotas = { published: published.rows[0]?.id ?? '', draft: draft.rows[0]?.id ?? '' };
  });

  afterEach(async () => {
    await client.end();
    await withClient(databaseUrl('postgres'), (admin) =>
      admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  describe('when Shifts were left as the old code left them, each with a Declined answer and a reason', () => {
    let shifts: { name: string; id: string }[];

    beforeEach(async () => {
      const told = { staff: SAM, startsAt: NINE, endsAt: FIVE };
      shifts = await Promise.all([
        seedShift('matches what was notified', { notified: told }),
        seedShift('time changed', { startsAt: TEN, endsAt: SIX, notified: told }),
        seedShift('given to Jo', { staff: JO, notified: told }),
        seedShift('added and never sent', { notified: null }),
        seedShift('Until Close end followed the close', {
          untilClose: true,
          endsAt: SIX,
          notified: { ...told, untilClose: true },
        }),
        seedShift('switched to Until Close', { untilClose: true, notified: told }),
        seedShift('deleted, as notified', { deleted: true, notified: told }),
        seedShift('edited and then deleted', { deleted: true, startsAt: TEN, endsAt: SIX, notified: told }),
        seedShift('in a Draft Rota', { rota: 'draft', startsAt: TEN, endsAt: SIX, notified: told }),
      ]);
      await runMigrations(client, [RESET_MIGRATION]);
    });

    it('clears exactly the answers that belonged to another version, another person or an unsent Shift', async () => {
      const cleared = await Promise.all(
        shifts.map(async ({ name, id }) => [name, (await answerOf(id))?.response === 'pending'] as const),
      );
      expect(Object.fromEntries(cleared)).toEqual({
        'matches what was notified': false,
        'time changed': true,
        'given to Jo': true,
        'added and never sent': true,
        'Until Close end followed the close': false,
        'switched to Until Close': true,
        'deleted, as notified': false,
        'edited and then deleted': true,
        'in a Draft Rota': false,
      });
    });

    it('clears the reason and the answer time with it, and keeps them on an answer it leaves', async () => {
      const [kept, reset] = await Promise.all([answerOf(shifts[0]?.id ?? ''), answerOf(shifts[1]?.id ?? '')]);
      expect([kept?.decline_reason, reset?.decline_reason, reset?.responded_at]).toEqual(['Dentist', null, null]);
    });
  });
});
