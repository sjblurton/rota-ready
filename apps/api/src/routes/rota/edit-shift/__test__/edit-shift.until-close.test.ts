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
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = {
  id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c',
  email: 'other@example.com',
};
const WEEK_START = '2026-11-16';
const MONDAY = 1;
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };

function venuePath(venueId: string) {
  return `/api/venues/${venueId}`;
}

type ShiftPathArguments = { venueId: string; shiftId: string };

async function shiftPath(db: Db, { venueId, shiftId }: ShiftPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${WEEK_START}/shifts/${shiftId}`;
}

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId with Until Close', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let sam: { id: string };
  let rota: { id: string; venueId: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
    await app.request('PUT', `${await firstDepartmentPath(app.db, ownVenue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
  });

  afterEach(() => app.close());

  describe('when Sam has a Shift from 18:00 to 22:00 on Monday', () => {
    let shift: { id: string };

    beforeEach(async () => {
      shift = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T18:00:00.000Z',
        endsAt: '2026-11-16T22:00:00.000Z',
      });
    });

    describe('when a member of another venue makes it Until Close', () => {
      beforeEach(async () => {
        await createUser(app.db, OTHER_OWNER);
        await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
        response = await app.request('PATCH', await shiftPath(app.db, { venueId: ownVenue.id, shiftId: shift.id }), {
          as: OTHER_OWNER,
          body: { staffMemberId: sam.id, startsAt: '2026-11-16T18:00:00.000Z', untilClose: true },
        });
      });

      it('responds with 404', () => {
        expect(response.status).toBe(404);
      });
    });

    describe('when the Owner makes it Until Close', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', await shiftPath(app.db, { venueId: ownVenue.id, shiftId: shift.id }), {
          as: OWNER,
          body: { staffMemberId: sam.id, startsAt: '2026-11-16T18:00:00.000Z', untilClose: true },
        });
      });

      it('ends it an hour after closing, the default Close-down Time, and marks it Until Close', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          expect.objectContaining({ endsAt: '2026-11-17T00:00:00.000Z', untilClose: true }),
        ]);
      });

      it('shows it as Until Close on the Rota', async () => {
        const rotaResponse = await app.request(
          'GET',
          `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${WEEK_START}`,
          {
            as: OWNER,
          },
        );
        expect(await rotaResponse.json()).toMatchObject({
          shifts: [expect.objectContaining({ id: shift.id, untilClose: true })],
        });
      });
    });

    describe("when Monday's Special Day closes at 21:00 with 30 minutes to close down, and the Owner makes it Until Close", () => {
      beforeEach(async () => {
        await app.request('PATCH', await firstDepartmentPath(app.db, ownVenue.id), {
          as: OWNER,
          body: { closeDownMinutes: 30 },
        });
        await app.request('POST', `${venuePath(ownVenue.id)}/special-days`, {
          as: OWNER,
          body: { date: WEEK_START, note: null, periods: [{ opensAt: '18:00', closesAt: '21:00' }] },
        });
        response = await app.request('PATCH', await shiftPath(app.db, { venueId: ownVenue.id, shiftId: shift.id }), {
          as: OWNER,
          body: { staffMemberId: sam.id, startsAt: '2026-11-16T18:00:00.000Z', untilClose: true },
        });
      });

      it("ends it 30 minutes after the Special Day's close", async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          expect.objectContaining({ endsAt: '2026-11-16T21:30:00.000Z', untilClose: true }),
        ]);
      });
    });

    describe("when the Owner makes it Until Close starting at 23:30, after the day's last period", () => {
      beforeEach(async () => {
        response = await app.request('PATCH', await shiftPath(app.db, { venueId: ownVenue.id, shiftId: shift.id }), {
          as: OWNER,
          body: { staffMemberId: sam.id, startsAt: '2026-11-16T23:30:00.000Z', untilClose: true },
        });
      });

      it('responds with 409 and the shift_no_close code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_no_close' }]);
      });

      it('keeps the Shift as it was', async () => {
        const rotaResponse = await app.request(
          'GET',
          `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${WEEK_START}`,
          {
            as: OWNER,
          },
        );
        expect(await rotaResponse.json()).toMatchObject({
          shifts: [
            expect.objectContaining({
              id: shift.id,
              startsAt: '2026-11-16T18:00:00.000Z',
              untilClose: false,
            }),
          ],
        });
      });
    });
  });

  describe('when Sam has an Until Close Shift from 18:00 on Monday', () => {
    let shift: { id: string };

    beforeEach(async () => {
      shift = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-16T18:00:00.000Z',
        endsAt: '2026-11-17T00:00:00.000Z',
        untilClose: true,
      });
    });

    describe('when the Owner gives it an end time of 22:00', () => {
      beforeEach(async () => {
        response = await app.request('PATCH', await shiftPath(app.db, { venueId: ownVenue.id, shiftId: shift.id }), {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-11-16T18:00:00.000Z',
            endsAt: '2026-11-16T22:00:00.000Z',
          },
        });
      });

      it('ends it at 22:00 and no longer Until Close', async () => {
        expect(await response.json()).toMatchObject({
          endsAt: '2026-11-16T22:00:00.000Z',
          untilClose: false,
        });
      });
    });
  });
});
