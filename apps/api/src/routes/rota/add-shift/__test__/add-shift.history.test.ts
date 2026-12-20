import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRotaFor, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts history', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let sam: { id: string; usualRoleId: string };

  async function addShift(body: object) {
    response = await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/shifts`, {
      as: OWNER,
      body,
    });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
  });

  afterEach(() => app.close());

  describe('when the Owner adds a Shift with notes', () => {
    beforeEach(() => addShift({ staffMemberId: sam.id, ...MONDAY_9_TO_5, notes: 'Open up' }));

    it('saves one entry with the User, the time, the Rota, the Shift and its values', async () => {
      const rota = await app.db.rota.findFirstOrThrow();
      const shift = await app.db.shift.findFirstOrThrow();
      expect(await app.db.rotaHistoryEntry.findMany()).toEqual([
        {
          id: expect.any(String) as string,
          venueId: venue.id,
          rotaId: rota.id,
          userId: OWNER.id,
          kind: 'shift_added',
          shiftId: shift.id,
          staffMemberId: null,
          before: null,
          after: {
            staffMemberId: sam.id,
            roleId: sam.usualRoleId,
            ...MONDAY_9_TO_5,
            untilClose: false,
            notes: 'Open up',
          },
          occurredAt: new Date('2026-11-14T10:00:00.000Z'),
        },
      ]);
    });
  });

  describe('when the Owner adds a Shift for Jo, who is not on a Week saved without them', () => {
    let jo: { id: string };

    beforeEach(async () => {
      jo = await createActiveStaffMember(app.db, venue.id, { ...SAM, name: 'Jo Bloggs', email: 'jo@example.com' });
      await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await addShift({ staffMemberId: jo.id, ...MONDAY_9_TO_5 });
    });

    it('saves a row_added entry for Jo as well as the shift_added entry', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany();
      expect(
        entries
          .map(({ kind, staffMemberId }) => [kind, staffMemberId])
          .toSorted(([a], [b]) => String(a).localeCompare(String(b))),
      ).toEqual([
        ['row_added', jo.id],
        ['shift_added', null],
      ]);
    });
  });

  describe('when the Shift is refused', () => {
    beforeEach(() =>
      addShift({ staffMemberId: sam.id, startsAt: MONDAY_9_TO_5.endsAt, endsAt: MONDAY_9_TO_5.startsAt }),
    );

    it('responds with 400', () => {
      expect(response.status).toBe(400);
    });

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count()).toBe(0);
    });
  });
});
