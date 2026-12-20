import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRole,
  createShift,
  createUser,
  createVenueFor,
  roleFor,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SHIFT_COUNT = 12;
const FIRST_HOUR = 8;

type TimedShift = { id: string; startsAt: string; endsAt: string };

function invertedAcrossAMiddleOne(shifts: TimedShift[]) {
  for (let first = 0; first < shifts.length; first++) {
    for (let last = first + 2; last < shifts.length; last++) {
      const firstShift = shifts[first];
      const lastShift = shifts[last];
      const middle = shifts[first + 1];
      if (firstShift && lastShift && middle && lastShift.id < firstShift.id) {
        return { firstShift, middle, lastShift };
      }
    }
  }
  throw new Error('No Shift scanned first has a larger id than one scanned last');
}

describe('POST /api/staff-links/:token/confirm-shifts while the Owner merges the Role of those Shifts', () => {
  let app: TestApp;
  let token: string;
  let kitchenId: string;
  let cookId: string;
  let venueId: string;
  let confirmed: Response;
  let merged: Response;
  let held: TimedShift[];

  async function waitForQueriesBlocked(count: number) {
    const deadline = performance.now() + 10_000;
    for (;;) {
      const [{ blocked }] = await app.db.$queryRaw<[{ blocked: number }]>`
        SELECT count(*)::int AS blocked FROM pg_stat_activity WHERE wait_event_type = 'Lock'`;
      if (blocked >= count) {
        return;
      }
      if (performance.now() > deadline) {
        throw new Error(`Fewer than ${count} queries waited on a lock`);
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-18T12:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    venueId = venue.id;
    const sam = await createActiveStaffMember(app.db, venue.id, {
      name: 'Sam Jones',
      role: 'Kitchen',
      email: 'sam@example.com',
      phone: null,
    });
    kitchenId = (await roleFor(app.db, { venueId, name: 'Kitchen' })).id;
    cookId = (await createRole(app.db, { venueId, name: 'Cook' })).id;
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, {
      as: OWNER,
    });
    ({ token } = (await link.json()) as { token: string });
    const rota = await createPublishedRotaFor(app.db, { venueId, weekStart: '2026-11-16' });
    for (let hour = FIRST_HOUR; hour < FIRST_HOUR + SHIFT_COUNT; hour++) {
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: `2026-11-19T${String(hour).padStart(2, '0')}:00:00.000Z`,
        endsAt: `2026-11-19T${String(hour).padStart(2, '0')}:30:00.000Z`,
      });
    }
    const scanned = await app.db.$queryRaw<{ id: string; startsAt: Date; endsAt: Date }[]>`
      SELECT id::text AS id, starts_at AS "startsAt", ends_at AS "endsAt" FROM shifts WHERE venue_id = ${venueId}::uuid
      ORDER BY ctid`;
    const { firstShift, middle, lastShift } = invertedAcrossAMiddleOne(
      scanned.map(({ id, startsAt, endsAt }) => ({
        id,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })),
    );
    held = [firstShift, lastShift];

    const holder = await holdShiftRow(middle.id);
    const merging = app.request('POST', `/api/venues/${venueId}/roles/${kitchenId}/merge`, {
      as: OWNER,
      body: { intoRoleId: cookId },
    });
    await waitForQueriesBlocked(1);
    const confirming = app.request('POST', `/api/staff-links/${token}/confirm-shifts`, {
      body: {
        shifts: held.map(({ id, startsAt, endsAt }) => ({
          shiftId: id,
          shown: { startsAt, endsAt, untilClose: false },
        })),
      },
    });
    await waitForQueriesBlocked(2);
    await holder.release();
    [merged, confirmed] = await Promise.all([merging, confirming]);
  });

  afterEach(() => app.close());

  async function holdShiftRow(shiftId: string) {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let locked!: () => void;
    const lockTaken = new Promise<void>((resolve) => (locked = resolve));
    const transaction = app.db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM shifts WHERE id = ${shiftId}::uuid FOR UPDATE`;
        locked();
        await released;
      },
      { timeout: 20_000 },
    );
    await lockTaken;
    return {
      async release() {
        release();
        await transaction;
      },
    };
  }

  it('merges the Role', () => {
    expect(merged.status).toBe(200);
  });

  it('confirms both Shifts', async () => {
    expect([
      confirmed.status,
      ((await confirmed.json()) as { confirmedShiftIds: string[] }).confirmedShiftIds.toSorted(),
    ]).toEqual([200, held.map(({ id }) => id).toSorted()]);
  });
});
