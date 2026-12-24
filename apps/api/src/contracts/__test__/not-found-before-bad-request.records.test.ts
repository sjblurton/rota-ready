import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = '2026-11-18T12:00:00.000Z';
const CHRISTMAS = { date: '2026-12-25', note: 'Christmas Day', periods: [] };
const THURSDAY_9_TO_5 = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z' };
const INVALID_BODY = { invalid: true, note: 5 };

describe('a request that names a Special Day in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  async function addChristmas(venueId: string, owner: typeof OWNER) {
    const added = await app.request('POST', `/api/venues/${venueId}/special-days`, { as: owner, body: CHRISTMAS });
    return ((await added.json()) as { id: string }).id;
  }

  function edit(specialDayId: string) {
    return app.request('PUT', `/api/venues/${ownVenue.id}/special-days/${specialDayId}`, {
      as: OWNER,
      body: INVALID_BODY,
    });
  }

  describe("when the Special Day is the Venue's own", () => {
    beforeEach(async () => {
      response = await edit(await addChristmas(ownVenue.id, OWNER));
    });

    it('responds with 400 invalid_request', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe("when the Special Day isn't there", () => {
    beforeEach(async () => {
      response = await edit(randomUUID());
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Special Day is another Venue's", () => {
    beforeEach(async () => {
      response = await edit(await addChristmas(otherVenue.id, OTHER_OWNER));
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});

describe('a request that names a Shift Need in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let ownDepartment: { id: string };
  let ownShiftNeed: { id: string };
  let theirShiftNeed: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', plan: plan.preview });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', plan: plan.preview });
    ownDepartment = await firstDepartmentOf(app.db, ownVenue.id);
    ownShiftNeed = await createShiftNeed(app.db, { venueId: ownVenue.id, roleName: 'Cook' });
    theirShiftNeed = await createShiftNeed(app.db, { venueId: otherVenue.id, roleName: 'Cook' });
  });

  afterEach(() => app.close());

  function edit(shiftNeedId: string) {
    return app.request('PUT', `/api/venues/${ownVenue.id}/departments/${ownDepartment.id}/shift-needs/${shiftNeedId}`, {
      as: OWNER,
      body: INVALID_BODY,
    });
  }

  describe('when the Shift Need is in the Department', () => {
    beforeEach(async () => {
      response = await edit(ownShiftNeed.id);
    });

    it('responds with 400 invalid_request', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe("when the Shift Need isn't there", () => {
    beforeEach(async () => {
      response = await edit(randomUUID());
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Shift Need is another Venue's", () => {
    beforeEach(async () => {
      response = await edit(theirShiftNeed.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});

describe('a Staff Link request that names a Shift in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let token: string;
  let ownShift: { id: string };
  let colleaguesShift: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, {
      name: 'Sam Jones',
      role: 'Chef',
      email: 'sam@example.com',
      phone: null,
    });
    const jo = await createActiveStaffMember(app.db, venue.id, {
      name: 'Jo Bloggs',
      role: 'Chef',
      email: 'jo@example.com',
      phone: null,
    });
    const published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-11-16' });
    ownShift = await createShift(app.db, { rota: published, staffMemberId: sam.id, ...THURSDAY_9_TO_5 });
    colleaguesShift = await createShift(app.db, { rota: published, staffMemberId: jo.id, ...THURSDAY_9_TO_5 });
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    ({ token } = (await link.json()) as { token: string });
  });

  afterEach(() => app.close());

  function respond(shiftId: string) {
    return app.request('PUT', `/api/staff-links/${token}/shifts/${shiftId}/cover-request`, { body: INVALID_BODY });
  }

  describe("when the Shift is Sam's own", () => {
    beforeEach(async () => {
      response = await respond(ownShift.id);
    });

    it('responds with 400 invalid_request', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });

  describe("when the Shift isn't there", () => {
    beforeEach(async () => {
      response = await respond(randomUUID());
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe("when the Shift is a colleague's", () => {
    beforeEach(async () => {
      response = await respond(colleaguesShift.id);
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
