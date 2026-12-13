import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor, firstDepartmentOf, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MONDAY = 1;
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };

describe('PUT /api/venues/:venueId/departments/:departmentId/opening-hours while another request saves', () => {
  let app: TestApp;
  let ownVenue: { id: string };
  let main: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', firstDepartment: 'Main' });
    main = await firstDepartmentOf(app.db, ownVenue);
  });

  afterEach(() => app.close());

  async function openingHoursPath(venue: { id: string }) {
    return `${await firstDepartmentPath(app.db, venue)}/opening-hours`;
  }

  async function setOpeningHours(venue: { id: string }, body: object, as = OWNER) {
    return app.request('PUT', await openingHoursPath(venue), { as, body });
  }

  async function periodsOn(venue: { id: string }, weekday: number, as = OWNER) {
    const openingHours = (await (await app.request('GET', await openingHoursPath(venue), { as })).json()) as {
      days: { weekday: number; periods: unknown[] }[];
    };
    return openingHours.days.find((day) => day.weekday === weekday)?.periods;
  }

  describe('when another request adds a Monday period while the Owner saves Monday', () => {
    let lock: VenueLock;

    beforeEach(async () => {
      lock = await app.holdVenueLock(ownVenue.id);
      const pending = setOpeningHours(ownVenue, { weekdays: [MONDAY], periods: [LUNCH] });
      await lock.waitForBlockedRequest();
      await lock.commitAfter((tx) =>
        tx.openingPeriod.create({
          data: {
            venueId: ownVenue.id,
            departmentId: main.id,
            weekday: MONDAY,
            opensAt: new Date('1970-01-01T18:00:00Z'),
            closesAt: new Date('1970-01-01T23:00:00Z'),
          },
        }),
      );
      await pending;
    });

    it("leaves Monday with only the Owner's periods", async () => {
      expect(await periodsOn(ownVenue, MONDAY)).toEqual([LUNCH]);
    });
  });
});
