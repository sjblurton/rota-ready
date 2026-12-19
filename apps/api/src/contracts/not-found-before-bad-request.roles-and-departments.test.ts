import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createRole, createUser, createVenueFor, firstDepartmentOf, roleFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const ARCHIVED_AT = new Date('2026-01-01');
const INVALID_BODY = { invalid: true, note: 5 };

type Fault = 'own' | 'unknown' | "another Venue's" | 'archived';
type Ids = Record<Fault, string>;
type EndpointIds = { role: Ids; department: Ids };

const faults: [Fault, number, string][] = [
  ['own', 400, 'invalid_request'],
  ['unknown', 404, 'not_found'],
  ["another Venue's", 404, 'not_found'],
  ['archived', 404, 'not_found'],
];

const endpoints: [string, 'POST' | 'PATCH', (ids: EndpointIds, fault: Fault) => string][] = [
  ['rename a Role', 'PATCH', ({ role }, fault) => `/roles/${role[fault]}`],
  ['merge a Role', 'POST', ({ role }, fault) => `/roles/${role[fault]}/merge`],
  ['move a Role', 'POST', ({ role }, fault) => `/roles/${role[fault]}/move`],
  ['update a Department', 'PATCH', ({ department }, fault) => `/departments/${department[fault]}`],
];

describe('a request that names a Role or Department in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let ids: EndpointIds;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    const ownDepartment = await firstDepartmentOf(app.db, ownVenue.id);
    const archivedDepartment = await createDepartment(app.db, {
      venueId: ownVenue.id,
      name: 'Terrace',
      archivedAt: ARCHIVED_AT,
    });
    const archivedRole = await createRole(app.db, {
      venueId: ownVenue.id,
      name: 'Retired',
      departmentId: ownDepartment.id,
    });
    await app.db.role.update({ where: { id: archivedRole.id }, data: { archivedAt: ARCHIVED_AT } });
    ids = {
      role: {
        own: (await roleFor(app.db, { venueId: ownVenue.id, name: 'Cook' })).id,
        unknown: randomUUID(),
        "another Venue's": (await roleFor(app.db, { venueId: otherVenue.id, name: 'Cook' })).id,
        archived: archivedRole.id,
      },
      department: {
        own: ownDepartment.id,
        unknown: randomUUID(),
        "another Venue's": (await firstDepartmentOf(app.db, otherVenue.id)).id,
        archived: archivedDepartment.id,
      },
    };
  });

  afterEach(() => app.close());

  describe.each(endpoints)('when the Owner sends it to %s', (_name, method, path) => {
    describe.each(faults)('when the %s record is named', (fault, status, code) => {
      beforeEach(async () => {
        response = await app.request(method, `/api/venues/${ownVenue.id}${path(ids, fault)}`, {
          as: OWNER,
          body: INVALID_BODY,
        });
      });

      it('answers 400 for its own record and 404 for any other', async () => {
        expect([response.status, await response.json()]).toEqual([status, { code }]);
      });
    });
  });
});
