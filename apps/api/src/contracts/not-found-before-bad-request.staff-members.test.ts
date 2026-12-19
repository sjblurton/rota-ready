import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createArchivedStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const INVALID_BODY = { invalid: true, note: 5 };

type Fault = 'own' | 'unknown' | "another Venue's" | 'archived';
type Ids = Record<Fault, string>;

const faults: [Fault, number, string][] = [
  ['own', 400, 'invalid_request'],
  ['unknown', 404, 'not_found'],
  ["another Venue's", 404, 'not_found'],
  ['archived', 404, 'not_found'],
];

const endpoints: [string, 'POST' | 'PUT' | 'PATCH', (id: string) => string][] = [
  ['edit a Staff Member', 'PATCH', (id) => `/staff-members/${id}`],
  ['set a Staff Member’s hours', 'PUT', (id) => `/staff-members/${id}/hours`],
  ['set a Staff Member’s note', 'PUT', (id) => `/staff-members/${id}/note`],
  ['set a Staff Member’s Roles', 'PUT', (id) => `/staff-members/${id}/roles`],
  ['add an Unavailable Date', 'POST', (id) => `/staff-members/${id}/unavailable-dates`],
  ['add an Unavailable Every Week', 'POST', (id) => `/staff-members/${id}/unavailable-every-week`],
];

describe('a request that names a Staff Member in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let staffMemberIds: Ids;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    const sam = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
    const theirs = { name: 'Alex Hart', role: 'Barista', email: 'alex@example.com', phone: null };
    const old = { name: 'Old Hand', role: 'Chef', phone: null };
    staffMemberIds = {
      own: (await createActiveStaffMember(app.db, ownVenue.id, sam)).id,
      unknown: randomUUID(),
      "another Venue's": (await createActiveStaffMember(app.db, otherVenue.id, theirs)).id,
      archived: (await createArchivedStaffMember(app.db, ownVenue.id, old)).id,
    };
  });

  afterEach(() => app.close());

  describe.each(endpoints)('when the Owner sends it to %s', (_name, method, path) => {
    describe.each(faults)('when the %s record is named', (fault, status, code) => {
      beforeEach(async () => {
        response = await app.request(method, `/api/venues/${ownVenue.id}${path(staffMemberIds[fault])}`, {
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
