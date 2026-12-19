import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_6 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T18:00:00.000Z' };

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string; usualRoleId: string };
  let jo: { id: string; usualRoleId: string };
  let shift: { id: string };

  async function editShift(body: object) {
    response = await app.request(
      'PATCH',
      `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/shifts/${shift.id}`,
      { as: OWNER, body },
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    shift = await createShift(app.db, {
      rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START }),
      staffMemberId: sam.id,
      ...MONDAY_9_TO_5,
    });
  });

  afterEach(() => app.close());

  describe('when the Owner moves the Shift to Jo and changes its times and notes', () => {
    beforeEach(() => editShift({ staffMemberId: jo.id, ...MONDAY_10_TO_6, notes: 'Cover the pass' }));

    it('saves a row_added entry for Jo, who was not on the Week', async () => {
      expect(await app.db.rotaHistoryEntry.findMany({ where: { kind: 'row_added' } })).toMatchObject([
        { userId: OWNER.id, staffMemberId: jo.id },
      ]);
    });

    it('saves one shift_edited entry holding the values before and after', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany({ where: { kind: 'shift_edited' } });
      expect(entries).toMatchObject([
        {
          venueId: venue.id,
          userId: OWNER.id,
          kind: 'shift_edited',
          shiftId: shift.id,
          before: { staffMemberId: sam.id, ...MONDAY_9_TO_5, untilClose: false, notes: null },
          after: {
            staffMemberId: jo.id,
            roleId: jo.usualRoleId,
            ...MONDAY_10_TO_6,
            untilClose: false,
            notes: 'Cover the pass',
          },
          occurredAt: new Date('2026-11-14T10:00:00.000Z'),
        },
      ]);
    });
  });

  describe('when the edit is refused', () => {
    beforeEach(() =>
      editShift({ staffMemberId: sam.id, startsAt: MONDAY_10_TO_6.endsAt, endsAt: MONDAY_10_TO_6.startsAt }),
    );

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
