import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

describe('PATCH /api/venues/:venueId/departments/:departmentId', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let main: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Main' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', firstDepartment: 'Main' });
    main = await firstDepartmentOf(app.db, ownVenue.id);
  });

  afterEach(() => app.close());

  type DepartmentPathArguments = { venueId: string; departmentId: string };

  function departmentPath({ venueId, departmentId }: DepartmentPathArguments) {
    return `/api/venues/${venueId}/departments/${departmentId}`;
  }

  async function nameOf(departmentId: string) {
    return (await app.db.department.findUniqueOrThrow({ where: { id: departmentId } })).name;
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: main.id }), {
        body: { name: 'Kitchen' },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe("when a member of another venue renames that venue's Department", () => {
    let otherMain: { id: string };

    beforeEach(async () => {
      otherMain = await firstDepartmentOf(app.db, otherVenue.id);
      response = await app.request('PATCH', departmentPath({ venueId: otherVenue.id, departmentId: otherMain.id }), {
        as: OWNER,
        body: { name: 'Kitchen' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves it unchanged', async () => {
      expect(await nameOf(otherMain.id)).toBe('Main');
    });
  });

  describe("when the Owner renames another venue's Department through their own Venue", () => {
    let otherMain: { id: string };

    beforeEach(async () => {
      otherMain = await firstDepartmentOf(app.db, otherVenue.id);
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: otherMain.id }), {
        as: OWNER,
        body: { name: 'Kitchen' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it('leaves it unchanged', async () => {
      expect(await nameOf(otherMain.id)).toBe('Main');
    });
  });

  describe('when the Owner renames a Department', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: main.id }), {
        as: OWNER,
        body: { name: ' Kitchen ' },
      });
    });

    it('responds with 200 and the Department, trimmed', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { id: main.id, name: 'Kitchen', closeDownMinutes: expect.any(Number) },
      ]);
    });

    it('keeps the new name', async () => {
      expect(await nameOf(main.id)).toBe('Kitchen');
    });
  });

  describe('when the Owner changes only its case', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: main.id }), {
        as: OWNER,
        body: { name: 'MAIN' },
      });
    });

    it('responds with 200 and the new spelling', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        { id: main.id, name: 'MAIN', closeDownMinutes: expect.any(Number) },
      ]);
    });
  });

  describe("when the new name is another Department's, in another case", () => {
    beforeEach(async () => {
      await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: main.id }), {
        as: OWNER,
        body: { name: 'bar' },
      });
    });

    it('responds with 409 and the department_name_taken code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'department_name_taken' }]);
    });

    it('leaves it unchanged', async () => {
      expect(await nameOf(main.id)).toBe('Main');
    });
  });

  describe('when the Department is archived', () => {
    let terrace: { id: string };

    beforeEach(async () => {
      terrace = await createDepartment(app.db, {
        venueId: ownVenue.id,
        name: 'Terrace',
        archivedAt: new Date('2026-01-01T00:00:00.000Z'),
      });
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: terrace.id }), {
        as: OWNER,
        body: { name: 'Garden' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Department id is not a UUID', () => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: 'kitchen' }), {
        as: OWNER,
        body: { name: 'Kitchen' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe.each([
    { scenario: 'the name is blank', name: '  ' },
    { scenario: 'the name is over 50 characters', name: 'x'.repeat(51) },
  ])('when $scenario', ({ name }) => {
    beforeEach(async () => {
      response = await app.request('PATCH', departmentPath({ venueId: ownVenue.id, departmentId: main.id }), {
        as: OWNER,
        body: { name },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });
  });
});
