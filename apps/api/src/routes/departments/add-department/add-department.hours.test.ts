import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MONDAY = 1;
const LUNCH = { opensAt: '12:00', closesAt: '15:00' };
const LATE_BAR = { opensAt: '17:00', closesAt: '01:00' };

interface Department {
  id: string;
  name: string;
  closeDownMinutes: number;
}

describe('POST /api/venues/:venueId/departments copies Opening Hours and Close-down Time', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let first: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Main' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Main' });
    first = await firstDepartmentOf(app.db, ownVenue.id);
    await setHours(first.id, LUNCH, 30);
  });

  afterEach(() => app.close());

  function departmentsPath(venueId: string) {
    return `/api/venues/${venueId}/departments`;
  }

  async function setHours(departmentId: string, period: object, closeDownMinutes: number) {
    await app.request('PUT', `${departmentsPath(ownVenue.id)}/${departmentId}/opening-hours`, {
      as: OWNER,
      body: { weekdays: [MONDAY], periods: [period] },
    });
    await app.request('PATCH', `${departmentsPath(ownVenue.id)}/${departmentId}`, {
      as: OWNER,
      body: { closeDownMinutes },
    });
  }

  async function mondayOf(departmentId: string) {
    const path = `${departmentsPath(ownVenue.id)}/${departmentId}/opening-hours`;
    const openingHours = (await (await app.request('GET', path, { as: OWNER })).json()) as {
      days: { weekday: number; periods: unknown[] }[];
    };
    return openingHours.days.find((day) => day.weekday === MONDAY)?.periods;
  }

  async function departmentNames() {
    const departments = (await (
      await app.request('GET', departmentsPath(ownVenue.id), { as: OWNER })
    ).json()) as Department[];
    return departments.map(({ name }) => name);
  }

  describe('when the Owner splits the only Department into Kitchen and Bar', () => {
    let added: Department;

    beforeEach(async () => {
      response = await app.request('POST', departmentsPath(ownVenue.id), {
        as: OWNER,
        body: { name: 'Bar', currentDepartmentName: 'Kitchen' },
      });
      added = (await response.json()) as Department;
    });

    it("gives the Bar the current Department's Close-down Time", () => {
      expect([response.status, added.closeDownMinutes]).toEqual([201, 30]);
    });

    it("gives the Bar the current Department's Opening Hours", async () => {
      expect(await mondayOf(added.id)).toEqual([LUNCH]);
    });
  });

  describe('when the Venue has Kitchen and Bar', () => {
    let bar: { id: string };

    beforeEach(async () => {
      bar = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
      await setHours(bar.id, LATE_BAR, 15);
    });

    describe('when the Owner adds Terrace copying the Bar', () => {
      let added: Department;

      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Terrace', copyHoursFrom: bar.id },
        });
        added = (await response.json()) as Department;
      });

      it("gives Terrace the Bar's Close-down Time", () => {
        expect([response.status, added.closeDownMinutes]).toEqual([201, 15]);
      });

      it("gives Terrace the Bar's Opening Hours", async () => {
        expect(await mondayOf(added.id)).toEqual([LATE_BAR]);
      });

      it('leaves the Bar with its own Opening Hours', async () => {
        expect(await mondayOf(bar.id)).toEqual([LATE_BAR]);
      });
    });

    describe('when the web app from before Department hours adds Terrace without saying', () => {
      let added: Department;

      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'Terrace' } });
        added = (await response.json()) as Department;
      });

      it("copies the first Department's Opening Hours and Close-down Time", async () => {
        expect([added.closeDownMinutes, await mondayOf(added.id)]).toEqual([30, [LUNCH]]);
      });
    });

    describe("when the Owner copies another venue's Department", () => {
      beforeEach(async () => {
        const otherMain = await firstDepartmentOf(app.db, otherVenue.id);
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Terrace', copyHoursFrom: otherMain.id },
        });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });

      it('adds no Department', async () => {
        expect(await departmentNames()).toEqual(['Main', 'Bar']);
      });
    });

    describe('when the Owner copies an archived Department', () => {
      beforeEach(async () => {
        const archived = await createDepartment(app.db, {
          venueId: ownVenue.id,
          name: 'Garden',
          archivedAt: new Date('2026-01-01'),
        });
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Terrace', copyHoursFrom: archived.id },
        });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });

    describe('when the Department to copy is not a UUID', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Terrace', copyHoursFrom: 'bar' },
        });
      });

      it('responds with 400 and the invalid_request code', async () => {
        expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
      });
    });
  });
});
