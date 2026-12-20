import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const ARCHIVED_AT = new Date('2026-01-01T00:00:00.000Z');

describe('POST /api/venues/:venueId/departments', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Main' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Main' });
  });

  afterEach(() => app.close());

  function departmentsPath(venueId: string) {
    return `/api/venues/${venueId}/departments`;
  }

  async function departmentNamesIn(venueId: string) {
    const departments = await app.db.department.findMany({
      where: { venueId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return departments.map(({ name }) => name);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('POST', departmentsPath(ownVenue.id), { body: { name: 'Bar' } });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      response = await app.request('POST', departmentsPath(otherVenue.id), {
        as: OWNER,
        body: { name: 'Bar', currentDepartmentName: 'Kitchen' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Departments unchanged", async () => {
      expect(await departmentNamesIn(otherVenue.id)).toEqual(['Main']);
    });
  });

  describe('when the Venue has one Department', () => {
    describe('when the Owner adds a second and renames the first in the same request', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: '  Bar ', currentDepartmentName: ' Kitchen ' },
        });
      });

      it('responds with 201 and the new Department, trimmed', async () => {
        expect([response.status, await response.json()]).toEqual([
          201,
          { id: expect.any(String), name: 'Bar', closeDownMinutes: expect.any(Number) },
        ]);
      });

      it('renames the first Department', async () => {
        expect(await departmentNamesIn(ownVenue.id)).toEqual(['Kitchen', 'Bar']);
      });
    });

    describe('when the Owner adds a second without renaming the first', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'Bar' } });
      });

      it('responds with 201 and keeps Main', async () => {
        expect([response.status, await departmentNamesIn(ownVenue.id)]).toEqual([201, ['Main', 'Bar']]);
      });
    });

    describe('when the new name is the new name for the first, in another case', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Bar', currentDepartmentName: 'BAR' },
        });
      });

      it('responds with 409 and the department_name_taken code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'department_name_taken' }]);
      });

      it('neither renames the first nor adds the second', async () => {
        expect(await departmentNamesIn(ownVenue.id)).toEqual(['Main']);
      });
    });

    describe("when the new name is the first Department's, in another case", () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'MAIN' } });
      });

      it('responds with 409 and the department_name_taken code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'department_name_taken' }]);
      });
    });

    describe.each([
      { scenario: 'the name is blank', body: { name: ' '.repeat(3) } },
      { scenario: 'the name is over 50 characters', body: { name: 'x'.repeat(51) } },
      { scenario: 'the new name for the first is blank', body: { name: 'Bar', currentDepartmentName: ' ' } },
    ])('when $scenario', ({ body }) => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body });
      });

      it('responds with 400 and the invalid_request code', async () => {
        expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
      });
    });
  });

  describe('when the Venue already has two Departments', () => {
    beforeEach(async () => {
      await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
    });

    describe('when the Owner adds a third', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'Floor' } });
      });

      it('responds with 201 and adds it', async () => {
        expect([response.status, await departmentNamesIn(ownVenue.id)]).toEqual([201, ['Main', 'Bar', 'Floor']]);
      });
    });

    describe('when the request also renames a current Department', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Floor', currentDepartmentName: 'Kitchen' },
        });
      });

      it('responds with 400 and the invalid_request code', async () => {
        expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
      });

      it('changes no Department', async () => {
        expect(await departmentNamesIn(ownVenue.id)).toEqual(['Main', 'Bar']);
      });
    });
  });

  describe('when the Venue has 19 Departments and two archived ones', () => {
    beforeEach(async () => {
      for (let number = 2; number <= 19; number++) {
        await createDepartment(app.db, { venueId: ownVenue.id, name: `Department ${number}` });
      }
      await createDepartment(app.db, { venueId: ownVenue.id, name: 'Old Terrace', archivedAt: ARCHIVED_AT });
      await createDepartment(app.db, { venueId: ownVenue.id, name: 'Old Cellar', archivedAt: ARCHIVED_AT });
    });

    describe('when another request adds a 20th while the Owner adds one', () => {
      let lock: VenueLock;

      beforeEach(async () => {
        lock = await app.holdVenueLock(ownVenue.id);
        const pending = app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'Bar' } });
        await lock.waitForBlockedRequest();
        await lock.commitAfter((tx) =>
          tx.department.create({ data: { venueId: ownVenue.id, name: 'Floor', nameKey: 'floor' } }),
        );
        response = await pending;
      });

      it('refuses the Owner with 409 and the department_limit_reached code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'department_limit_reached' }]);
      });
    });

    describe('when the Owner adds a 20th', () => {
      beforeEach(async () => {
        response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'Bar' } });
      });

      it('responds with 201, since archived Departments do not count', () => {
        expect(response.status).toBe(201);
      });

      describe('when the Owner adds a 21st', () => {
        beforeEach(async () => {
          response = await app.request('POST', departmentsPath(ownVenue.id), { as: OWNER, body: { name: 'Floor' } });
        });

        it('responds with 409 and the department_limit_reached code', async () => {
          expect([response.status, await response.json()]).toEqual([409, { code: 'department_limit_reached' }]);
        });

        it('adds no Department', async () => {
          expect(await app.db.department.count({ where: { venueId: ownVenue.id, archivedAt: null } })).toBe(20);
        });
      });
    });
  });
});
