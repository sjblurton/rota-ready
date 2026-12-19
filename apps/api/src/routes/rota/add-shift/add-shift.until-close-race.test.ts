import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Bar', email: 'sam@example.com', phone: null };
const WEEK_START = '2026-11-16';
const MONDAY = 1;

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/shifts with Until Close while the hours change', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      closeDownMinutes: 60,
    });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await app.request('PUT', `${await firstDepartmentPath(app.db, venue.id)}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [{ opensAt: '18:00', closesAt: '23:00' }] },
    });
  });

  afterEach(() => app.close());

  describe("when another request moves Monday's close to 01:00 while the Owner adds an Until Close Shift", () => {
    let response: Response;

    beforeEach(async () => {
      const lock: VenueLock = await app.holdVenueLock(venue.id);
      const pending = app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/shifts`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2026-11-16T18:00:00.000Z', untilClose: true },
      });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.openingPeriod.updateMany({
          where: { venueId: venue.id },
          data: { closesAt: new Date('1970-01-01T01:00:00Z') },
        }),
      );
      response = await pending;
    });

    it('ends the Shift at the new close plus Close-down Time', async () => {
      expect(await response.json()).toMatchObject({ endsAt: '2026-11-17T02:00:00.000Z', untilClose: true });
    });
  });
});
