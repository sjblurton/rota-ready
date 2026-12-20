import { randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { migrateFreshDatabase, SECURITY_BASELINE_LOCK, withSecurityBaselineLock } from './fresh-database.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const MIGRATION_COUNT = readdirSync(new URL('../prisma/migrations/', import.meta.url), {
  withFileTypes: true,
}).filter((entry) => entry.isDirectory()).length;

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

async function appliedMigrationCount(database: string) {
  return withClient(databaseUrl(database), async (client) => {
    const { rows } = await client.query<{ table: string | null }>(
      `SELECT to_regclass('public._prisma_migrations')::text AS table`,
    );
    if (!rows[0]?.table) {
      return 0;
    }
    const applied = await client.query<{ count: string }>(
      'SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL',
    );
    return Number(applied.rows[0]?.count);
  });
}

async function waitingAdvisoryLockCount() {
  return withClient(databaseUrl('postgres'), async (client) => {
    const { rows } = await client.query<{ count: string }>(
      `SELECT count(*) FROM pg_locks
       WHERE locktype = 'advisory' AND classid = 0 AND objid = $1 AND NOT granted`,
      [SECURITY_BASELINE_LOCK],
    );
    return Number(rows[0]?.count);
  });
}

allowSlowHooks();

describe('migrating a fresh database', () => {
  let database: string;

  beforeEach(async () => {
    database = `rota_ready_fresh_${randomBytes(6).toString('hex')}`;
    await withClient(databaseUrl('postgres'), (client) => client.query(`CREATE DATABASE ${database}`));
  });

  afterEach(async () => {
    await withClient(databaseUrl('postgres'), (client) =>
      client.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`),
    );
  });

  describe('when another run holds the security baseline lock', () => {
    let releaseLock: () => void;
    let lockHeld: Promise<void>;
    let migration: Promise<void>;

    beforeEach(async () => {
      const lockTaken = Promise.withResolvers<undefined>();
      const release = Promise.withResolvers<undefined>();
      releaseLock = () => release.resolve(undefined);
      lockHeld = withSecurityBaselineLock(databaseUrl('postgres'), async () => {
        lockTaken.resolve(undefined);
        await release.promise;
      });
      await lockTaken.promise;
      const waitingBefore = await waitingAdvisoryLockCount();
      migration = migrateFreshDatabase(databaseUrl(database));
      await vi.waitFor(async () => expect(await waitingAdvisoryLockCount()).toBeGreaterThan(waitingBefore), {
        timeout: 10_000,
      });
    });

    afterEach(async () => {
      releaseLock();
      await lockHeld;
      await migration.catch(() => undefined);
    });

    it('applies no migration while the lock is held', async () => {
      expect(await appliedMigrationCount(database)).toBe(0);
    });

    describe('when the lock is released', () => {
      beforeEach(async () => {
        releaseLock();
        await migration;
      });

      it('applies every migration', async () => {
        expect(await appliedMigrationCount(database)).toBe(MIGRATION_COUNT);
      });
    });
  });
});
