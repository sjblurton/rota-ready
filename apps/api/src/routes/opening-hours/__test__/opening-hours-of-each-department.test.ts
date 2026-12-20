import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MONDAY = 1;
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const LATE_BAR = { opensAt: '17:00', closesAt: '01:00' };
const ALL_DAY = { opensAt: '11:00', closesAt: '23:00' };

describe('/api/venues/:venueId/departments/:departmentId/opening-hours', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let otherMain: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Main' });
    kitchen = await firstDepartmentOf(app.db, ownVenue.id);
    bar = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
    otherMain = await firstDepartmentOf(app.db, otherVenue.id);
  });

  afterEach(() => app.close());

  type DepartmentHoursPathArguments = { venueId: string; departmentId: string };

  function departmentHoursPath({ venueId, departmentId }: DepartmentHoursPathArguments) {
    return `/api/venues/${venueId}/departments/${departmentId}/opening-hours`;
  }

  function venueHoursPath(venueId: string) {
    return `/api/venues/${venueId}/opening-hours`;
  }

  async function mondayAt(path: string, as = OWNER) {
    const openingHours = (await (await app.request('GET', path, { as })).json()) as {
      days: { weekday: number; periods: unknown[] }[];
    };
    return openingHours.days.find((day) => day.weekday === MONDAY)?.periods;
  }

  describe('when a member of another venue reads them', () => {
    beforeEach(async () => {
      response = await app.request('GET', departmentHoursPath({ venueId: otherVenue.id, departmentId: otherMain.id }), {
        as: OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when a member of another venue sets them', () => {
    beforeEach(async () => {
      await app.request('PUT', departmentHoursPath({ venueId: otherVenue.id, departmentId: otherMain.id }), {
        as: OTHER_OWNER,
        body: { weekdays: [MONDAY], periods: [ALL_DAY] },
      });
      response = await app.request('PUT', departmentHoursPath({ venueId: otherVenue.id, departmentId: otherMain.id }), {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [LUNCH] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Department unchanged", async () => {
      expect(
        await mondayAt(departmentHoursPath({ venueId: otherVenue.id, departmentId: otherMain.id }), OTHER_OWNER),
      ).toEqual([ALL_DAY]);
    });
  });

  describe("when the Owner names another venue's Department under their own Venue", () => {
    beforeEach(async () => {
      response = await app.request('PUT', departmentHoursPath({ venueId: ownVenue.id, departmentId: otherMain.id }), {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [LUNCH] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Department id is not a UUID', () => {
    beforeEach(async () => {
      response = await app.request('GET', departmentHoursPath({ venueId: ownVenue.id, departmentId: 'bar' }), {
        as: OWNER,
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner sets the hours of an archived Department', () => {
    beforeEach(async () => {
      const archived = await createDepartment(app.db, {
        venueId: ownVenue.id,
        name: 'Terrace',
        archivedAt: new Date('2026-01-01'),
      });
      response = await app.request('PUT', departmentHoursPath({ venueId: ownVenue.id, departmentId: archived.id }), {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [LUNCH] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Owner sets the Bar's Monday", () => {
    beforeEach(async () => {
      await app.request('PUT', departmentHoursPath({ venueId: ownVenue.id, departmentId: kitchen.id }), {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [LUNCH] },
      });
      response = await app.request('PUT', departmentHoursPath({ venueId: ownVenue.id, departmentId: bar.id }), {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [LATE_BAR] },
      });
    });

    it("responds with 200 and the Bar's week", async () => {
      const { days } = (await response.json()) as { days: { weekday: number; periods: unknown[] }[] };
      expect([response.status, days[0]]).toEqual([200, { weekday: MONDAY, periods: [LATE_BAR] }]);
    });

    it("keeps the Bar's hours", async () => {
      expect(await mondayAt(departmentHoursPath({ venueId: ownVenue.id, departmentId: bar.id }))).toEqual([LATE_BAR]);
    });

    it("leaves the Kitchen's hours alone", async () => {
      expect(await mondayAt(departmentHoursPath({ venueId: ownVenue.id, departmentId: kitchen.id }))).toEqual([LUNCH]);
    });
  });

  describe('when a request sets hours on the Venue itself', () => {
    beforeEach(async () => {
      response = await app.request('PUT', venueHoursPath(ownVenue.id), {
        as: OWNER,
        body: { weekdays: [MONDAY], periods: [ALL_DAY] },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves every Department's hours unchanged", async () => {
      expect([
        await mondayAt(departmentHoursPath({ venueId: ownVenue.id, departmentId: kitchen.id })),
        await mondayAt(departmentHoursPath({ venueId: ownVenue.id, departmentId: bar.id })),
      ]).toEqual([[], []]);
    });
  });
});
