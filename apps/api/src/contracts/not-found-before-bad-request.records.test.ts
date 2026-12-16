import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createShift,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  roleFor,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = '2026-11-18T12:00:00.000Z';
const CHRISTMAS = '2026-12-25';
const THURSDAY_9_TO_5 = { startsAt: '2026-11-19T09:00:00.000Z', endsAt: '2026-11-19T17:00:00.000Z' };
const INVALID_BODY = { invalid: true, note: 5 };
const ARCHIVED_AT = new Date('2026-01-01');

type Kind = 'role' | 'staffMember' | 'specialDay' | 'department';
type Fault = 'own' | 'unknown' | "another Venue's" | 'archived';
type Method = 'POST' | 'PUT' | 'PATCH';

type Ids = Partial<Record<Fault, string>>;

const endpoints: [string, Method, Kind, (id: string) => string][] = [
  ['rename a Role', 'PATCH', 'role', (id) => `/roles/${id}`],
  ['merge a Role', 'POST', 'role', (id) => `/roles/${id}/merge`],
  ['move a Role', 'POST', 'role', (id) => `/roles/${id}/move`],
  ['edit a Staff Member', 'PATCH', 'staffMember', (id) => `/staff-members/${id}`],
  ['set a Staff Member’s hours', 'PUT', 'staffMember', (id) => `/staff-members/${id}/hours`],
  ['set a Staff Member’s note', 'PUT', 'staffMember', (id) => `/staff-members/${id}/note`],
  ['set a Staff Member’s Roles', 'PUT', 'staffMember', (id) => `/staff-members/${id}/roles`],
  ['add an Unavailable Date', 'POST', 'staffMember', (id) => `/staff-members/${id}/unavailable-dates`],
  ['add an Unavailable Every Week', 'POST', 'staffMember', (id) => `/staff-members/${id}/unavailable-every-week`],
  ['edit a Special Day', 'PUT', 'specialDay', (id) => `/special-days/${id}`],
  ['update a Department', 'PATCH', 'department', (id) => `/departments/${id}`],
];

const STATUS_OF: Record<Fault, number> = { own: 400, unknown: 404, "another Venue's": 404, archived: 404 };

function faultsOf(kind: Kind): Fault[] {
  return kind === 'specialDay'
    ? ['own', 'unknown', "another Venue's"]
    : ['own', 'unknown', "another Venue's", 'archived'];
}

describe('a request that names a record in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let ids: Record<Kind, Ids>;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', timeZone: 'Europe/London' });
    const ownDepartment = await firstDepartmentOf(app.db, ownVenue);
    const archivedDepartment = await createDepartment(app.db, ownVenue, 'Terrace', { archivedAt: ARCHIVED_AT });
    const archivedRole = await createRole(app.db, ownVenue, 'Retired', { department: ownDepartment });
    await app.db.role.update({ where: { id: archivedRole.id }, data: { archivedAt: ARCHIVED_AT } });
    const sam = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
    const theirs = { name: 'Alex Hart', role: 'Barista', email: 'alex@example.com', phone: null };
    const special = await app.request('POST', `/api/venues/${ownVenue.id}/special-days`, {
      as: OWNER,
      body: { date: CHRISTMAS, note: 'Christmas Day', periods: [] },
    });
    const theirSpecial = await app.request('POST', `/api/venues/${otherVenue.id}/special-days`, {
      as: OTHER_OWNER,
      body: { date: CHRISTMAS, note: 'Christmas Day', periods: [] },
    });
    ids = {
      role: {
        own: (await roleFor(app.db, ownVenue, 'Cook')).id,
        unknown: randomUUID(),
        "another Venue's": (await roleFor(app.db, otherVenue, 'Cook')).id,
        archived: archivedRole.id,
      },
      staffMember: {
        own: (await createActiveStaffMember(app.db, ownVenue, sam)).id,
        unknown: randomUUID(),
        "another Venue's": (await createActiveStaffMember(app.db, otherVenue, theirs)).id,
        archived: (await createArchivedStaffMember(app.db, ownVenue, { name: 'Old Hand', role: 'Chef', phone: null }))
          .id,
      },
      specialDay: {
        own: ((await special.json()) as { id: string }).id,
        unknown: randomUUID(),
        "another Venue's": ((await theirSpecial.json()) as { id: string }).id,
      },
      department: {
        own: ownDepartment.id,
        unknown: randomUUID(),
        "another Venue's": (await firstDepartmentOf(app.db, otherVenue)).id,
        archived: archivedDepartment.id,
      },
    };
  });

  afterEach(() => app.close());

  describe.each(endpoints)('when the Owner sends it to %s', (_name, method, kind, path) => {
    describe.each(faultsOf(kind))('when the %s record is named', (fault) => {
      beforeEach(async () => {
        response = await app.request(method, `/api/venues/${ownVenue.id}${path(ids[kind][fault] ?? '')}`, {
          as: OWNER,
          body: INVALID_BODY,
        });
      });

      it('answers 400 for its own record and 404 for any other', async () => {
        const status = STATUS_OF[fault];
        expect([response.status, await response.json()]).toEqual([
          status,
          { code: status === 400 ? 'invalid_request' : 'not_found' },
        ]);
      });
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
    ownVenue = await createVenueFor(app.db, OWNER, { name: 'The Crown', plan: plan.preview });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER, { name: 'The Anchor', plan: plan.preview });
    ownDepartment = await firstDepartmentOf(app.db, ownVenue);
    ownShiftNeed = await createShiftNeed(app.db, ownVenue, 'Cook');
    theirShiftNeed = await createShiftNeed(app.db, otherVenue, 'Cook');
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
    const venue = await createVenueFor(app.db, OWNER, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue, {
      name: 'Sam Jones',
      role: 'Chef',
      email: 'sam@example.com',
      phone: null,
    });
    const jo = await createActiveStaffMember(app.db, venue, {
      name: 'Jo Bloggs',
      role: 'Chef',
      email: 'jo@example.com',
      phone: null,
    });
    const published = await createPublishedRotaFor(app.db, venue, '2026-11-16');
    ownShift = await createShift(app.db, published, sam, THURSDAY_9_TO_5);
    colleaguesShift = await createShift(app.db, published, jo, THURSDAY_9_TO_5);
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    ({ token } = (await link.json()) as { token: string });
  });

  afterEach(() => app.close());

  function respond(shiftId: string) {
    return app.request('PUT', `/api/staff-links/${token}/shifts/${shiftId}/response`, { body: INVALID_BODY });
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
