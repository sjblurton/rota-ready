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
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

type ShiftPathArguments = { venueId: string; weekStart: string; shiftId: string };

async function shiftPath(db: Db, { venueId, weekStart, shiftId }: ShiftPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/shifts/${shiftId}`;
}

function storedShifts(app: TestApp) {
  return app.db.shift.findMany({
    select: { id: true, staffMemberId: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: 'asc' },
  });
}

describe('PATCH /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts/:shiftId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let sam: { id: string; usualRoleId: string };
  let rota: { id: string; venueId: string; departmentId: string };
  let shift: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
    rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
    shift = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
  });

  afterEach(() => app.close());

  describe.each([
    {
      scenario: 'the end is before the start',
      times: { startsAt: '2026-11-16T17:00:00.000Z', endsAt: '2026-11-16T09:00:00.000Z' },
    },
    {
      scenario: 'the Shift is longer than 16 hours',
      times: { startsAt: '2026-11-16T06:00:00.000Z', endsAt: '2026-11-16T23:00:00.000Z' },
    },
    {
      scenario: 'the start is in the next Week',
      times: { startsAt: '2026-11-23T09:00:00.000Z', endsAt: '2026-11-23T17:00:00.000Z' },
    },
    {
      scenario: 'the start is not on a 15-minute step',
      times: { startsAt: '2026-11-16T09:10:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' },
    },
  ])('when $scenario', ({ times }) => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        await shiftPath(app.db, { venueId: ownVenue.id, weekStart: WEEK_START, shiftId: shift.id }),
        {
          as: OWNER,
          body: { staffMemberId: sam.id, ...times },
        },
      );
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('leaves the Shift as it was', async () => {
      expect(await storedShifts(app)).toEqual([
        {
          id: shift.id,
          staffMemberId: sam.id,
          startsAt: new Date(MONDAY_9_TO_5.startsAt),
          endsAt: new Date(MONDAY_9_TO_5.endsAt),
        },
      ]);
    });
  });
});
