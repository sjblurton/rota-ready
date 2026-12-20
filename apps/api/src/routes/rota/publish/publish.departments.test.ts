import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bartender', email: 'alex@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const TUESDAY_9_TO_5 = { startsAt: '2026-11-17T09:00:00.000Z', endsAt: '2026-11-17T17:00:00.000Z' };
const WEDNESDAY_9_TO_5 = { startsAt: '2026-11-18T09:00:00.000Z', endsAt: '2026-11-18T17:00:00.000Z' };

type RotaPathArguments = { venueId: string; departmentId: string };

function rotaPath({ venueId, departmentId }: RotaPathArguments) {
  return `/api/venues/${venueId}/departments/${departmentId}/rotas/${WEEK_START}`;
}

function recipients(app: TestApp) {
  return app.outbox.sent.map(({ to }) => to).toSorted();
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/publish', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let kitchen: { id: string };
  let bar: { id: string };
  let sam: { id: string };
  let samKitchenShift: { id: string };

  async function addShift(departmentId: string, body: object) {
    const added = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId })}/shifts`, {
      as: OWNER,
      body,
    });
    return (await added.json()) as { id: string };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-10T10:00:00.000Z');
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    await moveVenueToPro(app.db, venue.id);
    kitchen = await firstDepartmentOf(app.db, venue.id);
    bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    samKitchenShift = await addShift(kitchen.id, { staffMemberId: sam.id, ...MONDAY_9_TO_5 });
    await addShift(bar.id, { staffMemberId: alex.id, ...MONDAY_9_TO_5 });
    await addShift(bar.id, { staffMemberId: sam.id, ...TUESDAY_9_TO_5, roleId: bartender.id });
  });

  afterEach(() => app.close());

  describe('when the Owner publishes the Kitchen Rota', () => {
    beforeEach(async () => {
      response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/publish`, {
        as: OWNER,
      });
    });

    it("emails Sam, who is on Kitchen's Rota", () => {
      expect([response.status, recipients(app)]).toContainEqual(['sam@example.com']);
    });

    it("emails nobody who is only on Bar's Rota", () => {
      expect(recipients(app)).not.toContain('alex@example.com');
    });

    it('shows Kitchen Published and Bar still a Draft', async () => {
      const statuses = await app.request('GET', `/api/venues/${venue.id}/rotas/${WEEK_START}/statuses`, {
        as: OWNER,
      });
      expect(await statuses.json()).toEqual([
        { departmentId: kitchen.id, status: 'published' },
        { departmentId: bar.id, status: 'draft' },
      ]);
    });

    it("keeps Bar's Rota a Draft", async () => {
      const barRota = await app.request('GET', rotaPath({ venueId: venue.id, departmentId: bar.id }), { as: OWNER });
      expect(await barRota.json()).toMatchObject({ status: 'draft' });
    });

    describe('when the Owner then publishes the Bar Rota', () => {
      beforeEach(async () => {
        app.outbox.sent.length = 0;
        response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: bar.id })}/publish`, {
          as: OWNER,
        });
      });

      it('emails Alex', () => {
        expect([response.status, recipients(app)]).toContainEqual(expect.arrayContaining(['alex@example.com']));
      });

      it('emails Sam again, since Sam works in Bar too', () => {
        expect(recipients(app)).toContain('sam@example.com');
      });
    });

    describe("when the Owner moves Sam's Kitchen Shift and sends Bar's updates", () => {
      beforeEach(async () => {
        app.outbox.sent.length = 0;
        await app.request(
          'PATCH',
          `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/shifts/${samKitchenShift.id}`,
          {
            as: OWNER,
            body: { staffMemberId: sam.id, ...WEDNESDAY_9_TO_5 },
          },
        );
        response = await app.request('POST', `${rotaPath({ venueId: venue.id, departmentId: bar.id })}/send-updates`, {
          as: OWNER,
        });
      });

      it("refuses, since Bar's Rota isn't Published", async () => {
        expect([response.status, await response.json(), recipients(app)]).toEqual([
          409,
          { code: 'rota_not_published' },
          [],
        ]);
      });

      describe("when the Owner sends Kitchen's updates", () => {
        beforeEach(async () => {
          response = await app.request(
            'POST',
            `${rotaPath({ venueId: venue.id, departmentId: kitchen.id })}/send-updates`,
            { as: OWNER },
          );
        });

        it('emails Sam the change', () => {
          expect([response.status, recipients(app)]).toEqual([200, ['sam@example.com']]);
        });
      });
    });
  });
});

describe('GET /api/venues/:venueId/rotas/:weekStart/statuses', () => {
  let app: TestApp;
  let response: Response;
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  describe("when the Owner asks for another Venue's statuses", () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/venues/${otherVenue.id}/rotas/${WEEK_START}/statuses`, {
        as: OWNER,
      });
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the week is not a Monday', () => {
    beforeEach(async () => {
      response = await app.request('GET', `/api/venues/${otherVenue.id}/rotas/2026-11-17/statuses`, {
        as: OTHER_OWNER,
      });
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
