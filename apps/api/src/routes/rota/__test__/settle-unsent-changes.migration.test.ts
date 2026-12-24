import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '#src/lib/db.js';
import { settleUnsentChangesOfDepartment } from '#src/modules/shift-notifications/settle-unsent-changes.js';
import { supabasePublicDefaults, withSecurityBaselineLock } from '#test/fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATIONS = new URL('../../../../prisma/migrations/', import.meta.url);
const SECURITY_BASELINE_MIGRATION = '20261117000000_security_baseline';
const SETTLE_MIGRATION = '20261219100000_settle_unsent_changes_and_reset_answers';
const SHIFT_VERSION_MIGRATION = '20261221120000_shift_version';
const COVER_REQUEST_MIGRATION = '20261224120000_shift_cover_request';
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
  previous?: { staff: string; startsAt: string; endsAt: string };
  removedBefore?: { staff: string; startsAt: string; endsAt: string };
  deleted?: boolean;
  response?: 'pending' | 'confirmed' | 'declined';
}

allowSlowHooks();

describe('the migration that settles unsent changes of archived Departments', () => {
  let templateDatabase: string;
  const databases: string[] = [];
  let seeded: string;
  let department: string;
  let rota: string;

  async function createDatabaseFrom(template: string) {
    const name = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    databases.push(name);
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${name} TEMPLATE ${template}`));
    return name;
  }

  async function seedShift(client: pg.Client, shift: OldShift) {
    const { notified, previous } = shift;
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO shifts (id, venue_id, rota_id, department_id, staff_member_id, starts_at, ends_at, until_close,
         role_id, response, decline_reason, responded_at, deleted_at,
         notified_staff_member_id, notified_starts_at, notified_ends_at, notified_until_close,
         previous_staff_member_id, previous_starts_at, previous_ends_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $14, 'Dentist', '2026-11-20T10:00:00Z',
         $9, $10, $11, $12, $13, $15, $16, $17) RETURNING id`,
      [
        VENUE,
        rota,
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
        shift.response ?? 'declined',
        previous?.staff ?? null,
        previous?.startsAt ?? null,
        previous?.endsAt ?? null,
      ],
    );
    const id = rows[0]?.id ?? '';
    if (shift.removedBefore) {
      await client.query(
        `INSERT INTO shift_removals (id, shift_id, staff_member_id, starts_at, ends_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
        [id, shift.removedBefore.staff, shift.removedBefore.startsAt, shift.removedBefore.endsAt],
      );
    }
  }

  async function snapshot(database: string) {
    return withClient(databaseUrl(database), async (client) => {
      const shifts = await client.query(
        `SELECT id, response, responded_at, deleted_at,
           notified_staff_member_id, notified_starts_at, notified_ends_at, notified_until_close,
           previous_staff_member_id, previous_starts_at, previous_ends_at, previous_until_close
         FROM shifts WHERE department_id = $1 ORDER BY id`,
        [department],
      );
      const removals = await client.query(
        `SELECT shift_id, staff_member_id, starts_at, ends_at, until_close
         FROM shift_removals ORDER BY shift_id, staff_member_id`,
      );
      return { shifts: shifts.rows, removals: removals.rows };
    });
  }

  async function answerTimesAndReasons(database: string) {
    const { rows } = await withClient(databaseUrl(database), (client) =>
      client.query<{ responded_at: Date | null; decline_reason: string | null }>(
        'SELECT responded_at, decline_reason FROM shifts ORDER BY id',
      ),
    );
    return rows;
  }

  beforeAll(async () => {
    templateDatabase = `rota_ready_migration_${randomBytes(6).toString('hex')}`;
    databases.push(templateDatabase);
    await withClient(databaseUrl('postgres'), (admin) => admin.query(`CREATE DATABASE ${templateDatabase}`));
    await withClient(databaseUrl(templateDatabase), (template) =>
      runMigrationsFromScratch(
        template,
        migrationNames.filter((name) => name < SETTLE_MIGRATION),
      ),
    );
  });

  afterAll(async () => {
    for (const database of databases) {
      await withClient(databaseUrl('postgres'), (admin) =>
        admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
      );
    }
  });

  describe('when an archived Department has Shifts changed, moved, deleted and untouched since the last update', () => {
    let migrated: Awaited<ReturnType<typeof snapshot>>;
    let settledByService: Awaited<ReturnType<typeof snapshot>>;
    let reasonsAfterMigration: Awaited<ReturnType<typeof answerTimesAndReasons>>;

    beforeEach(async () => {
      seeded = await createDatabaseFrom(templateDatabase);
      await withClient(databaseUrl(seeded), async (client) => {
        await client.query(`INSERT INTO venues (id, name, time_zone) VALUES ($1, 'The Crown', 'Europe/London')`, [
          VENUE,
        ]);
        department = (await client.query<{ id: string }>('SELECT id FROM departments WHERE venue_id = $1', [VENUE]))
          .rows[0]?.id as string;
        await client.query(
          `INSERT INTO roles (id, venue_id, department_id, name, name_key) VALUES ($1, $2, $3, 'Chef', 'chef')`,
          [CHEF, VENUE, department],
        );
        await client.query(
          `INSERT INTO staff_members (id, venue_id, name, usual_role_id, email) VALUES
             ($1, $3, 'Sam Jones', $4, 'sam@example.com'), ($2, $3, 'Jo Bloggs', $4, 'jo@example.com')`,
          [SAM, JO, VENUE, CHEF],
        );
        rota = (
          await client.query<{ id: string }>(
            `INSERT INTO rotas (id, venue_id, department_id, week_start, status, published_at)
             VALUES (gen_random_uuid(), $1, $2, '2026-11-23', 'published', '2026-11-20T09:00:00Z') RETURNING id`,
            [VENUE, department],
          )
        ).rows[0]?.id as string;
        const told = { staff: SAM, startsAt: NINE, endsAt: FIVE };
        const shifts: OldShift[] = [
          { notified: told },
          { startsAt: TEN, endsAt: SIX, notified: told },
          { staff: JO, notified: told },
          { notified: null },
          { notified: null, response: 'pending' },
          { untilClose: true, endsAt: SIX, notified: { ...told, untilClose: true } },
          { untilClose: true, notified: told },
          { notified: { ...told, untilClose: true } },
          { deleted: true, notified: told },
          { deleted: true, startsAt: TEN, endsAt: SIX, notified: told },
          { deleted: true, notified: null },
          { staff: JO, notified: told, previous: { staff: SAM, startsAt: TEN, endsAt: SIX } },
          { staff: JO, deleted: true, notified: told, removedBefore: { staff: SAM, startsAt: TEN, endsAt: SIX } },
          { startsAt: TEN, endsAt: SIX, notified: told, response: 'confirmed' },
        ];
        for (const shift of shifts) {
          await seedShift(client, shift);
        }
        await client.query('UPDATE departments SET archived_at = $2 WHERE id = $1', [
          department,
          '2026-11-22T09:00:00Z',
        ]);
      });
      const [byMigration, byService] = await Promise.all([createDatabaseFrom(seeded), createDatabaseFrom(seeded)]);
      await withClient(databaseUrl(byMigration), (client) => runMigrations(client, [SETTLE_MIGRATION]));
      await withClient(databaseUrl(byService), (client) =>
        runMigrations(client, [SHIFT_VERSION_MIGRATION, COVER_REQUEST_MIGRATION]),
      );
      const db = createDb(databaseUrl(byService));
      try {
        await db.$transaction((tx) => settleUnsentChangesOfDepartment(tx, department));
      } finally {
        await db.$disconnect();
      }
      [migrated, settledByService] = await Promise.all([snapshot(byMigration), snapshot(byService)]);
      reasonsAfterMigration = await answerTimesAndReasons(byMigration);
    });

    it('leaves the Shifts exactly as the Send Updates code leaves them', () => {
      expect(migrated.shifts).toEqual(settledByService.shifts);
    });

    it('clears the Decline Reason of each Shift whose answer it resets, and no other', () => {
      expect(reasonsAfterMigration.map(({ decline_reason }) => decline_reason)).toEqual(
        reasonsAfterMigration.map(({ responded_at }) => (responded_at === null ? null : 'Dentist')),
      );
    });

    it('writes the same removals as the Send Updates code', () => {
      expect(migrated.removals).toEqual(settledByService.removals);
    });

    it('changed something, so the comparison is not of two untouched copies', async () => {
      expect((await snapshot(seeded)).shifts).not.toEqual(migrated.shifts);
    });
  });
});
