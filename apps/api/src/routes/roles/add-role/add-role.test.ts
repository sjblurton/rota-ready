import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDepartment, createRole, createUser, createVenueFor, firstDepartmentOf } from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEW_ROLE = { name: 'Pastry' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

describe('/api/venues/:venueId/roles', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
  });

  afterEach(() => app.close());

  function rolesPath(venueId: string) {
    return `/api/venues/${venueId}/roles`;
  }

  async function roleNamesIn(venueId: string) {
    const roles = await app.db.role.findMany({ where: { venueId }, orderBy: { name: 'asc' } });
    return roles.map(({ name }) => name);
  }

  describe('POST /roles', () => {
    beforeEach(async () => {
      await createRole(app.db, { venueId: otherVenue.id, name: 'Bar' });
    });

    describe('when no token is sent', () => {
      beforeEach(async () => {
        response = await app.request('POST', rolesPath(ownVenue.id), { body: NEW_ROLE });
      });

      it('responds with 401', () => {
        expect(response.status).toBe(401);
      });
    });

    describe('when a member of another venue requests it', () => {
      beforeEach(async () => {
        response = await app.request('POST', rolesPath(otherVenue.id), { as: OWNER, body: NEW_ROLE });
      });

      it('responds with 404 and the not_found code', async () => {
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ code: 'not_found' });
      });

      it("leaves the other venue's Roles unchanged", async () => {
        expect(await roleNamesIn(otherVenue.id)).toEqual(['Bar']);
      });
    });
  });

  describe('POST /api/venues/:venueId/roles', () => {
    describe('when the Owner adds a Role without a Department', () => {
      let first: { id: string };

      beforeEach(async () => {
        first = await firstDepartmentOf(app.db, ownVenue.id);
        await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
        response = await app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name: '  Pastry ' } });
      });

      it("responds with 201 and the Role, trimmed, in the Venue's first Department", async () => {
        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({ id: expect.any(String), name: 'Pastry', departmentId: first.id });
      });

      it("adds it to the venue's list", async () => {
        expect(await roleNamesIn(ownVenue.id)).toEqual(['Pastry']);
      });
    });

    describe('when the Owner adds a Role to another Department', () => {
      let bar: { id: string };

      beforeEach(async () => {
        bar = await createDepartment(app.db, { venueId: ownVenue.id, name: 'Bar' });
        response = await app.request('POST', rolesPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Barista', departmentId: bar.id },
        });
      });

      it('responds with 201 and the Role in that Department', async () => {
        expect([response.status, await response.json()]).toEqual([
          201,
          { id: expect.any(String), name: 'Barista', departmentId: bar.id },
        ]);
      });
    });

    describe.each([
      {
        scenario: "another venue's Department",
        department: (app: TestApp) => firstDepartmentOf(app.db, otherVenue.id),
      },
      {
        scenario: 'an archived Department',
        department: (app: TestApp) =>
          createDepartment(app.db, {
            venueId: ownVenue.id,
            name: 'Terrace',
            archivedAt: new Date('2026-01-01T00:00:00.000Z'),
          }),
      },
    ])('when the Owner adds a Role to $scenario', ({ department }) => {
      beforeEach(async () => {
        const { id } = await department(app);
        response = await app.request('POST', rolesPath(ownVenue.id), {
          as: OWNER,
          body: { name: 'Barista', departmentId: id },
        });
      });

      it('responds with 404 and the not_found code', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });

      it('adds no Role', async () => {
        expect(await roleNamesIn(ownVenue.id)).toEqual([]);
      });
    });

    describe('when the venue already has the Role in another case', () => {
      beforeEach(async () => {
        await createRole(app.db, { venueId: ownVenue.id, name: 'Pastry' });
        response = await app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name: 'PASTRY' } });
      });

      it('responds with 409 and the role_name_taken code', async () => {
        expect(response.status).toBe(409);
        expect(await response.json()).toEqual({ code: 'role_name_taken' });
      });

      it('adds no second Role', async () => {
        expect(await roleNamesIn(ownVenue.id)).toEqual(['Pastry']);
      });
    });

    describe('when only another venue has the Role', () => {
      beforeEach(async () => {
        await createRole(app.db, { venueId: otherVenue.id, name: 'Pastry' });
        response = await app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name: 'Pastry' } });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });
    });

    describe.each([
      { scenario: 'the name is blank', name: ' '.repeat(3) },
      { scenario: 'the name is over 50 characters', name: 'x'.repeat(51) },
    ])('when $scenario', ({ name }) => {
      beforeEach(async () => {
        response = await app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name } });
      });

      it('responds with 400 and the invalid_request code', async () => {
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ code: 'invalid_request' });
      });
    });

    describe('when the venue has 49 Roles', () => {
      beforeEach(async () => {
        for (let number = 1; number <= 49; number++) {
          await createRole(app.db, { venueId: ownVenue.id, name: `Role ${number}` });
        }
      });

      describe('when another request adds a 50th while the Owner adds one', () => {
        let lock: VenueLock;

        beforeEach(async () => {
          lock = await app.holdVenueLock(ownVenue.id);
          const pending = app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name: 'Barista' } });
          await lock.waitForBlockedRequest();
          await lock.commitAfter(async (tx) =>
            tx.role.create({
              data: {
                venueId: ownVenue.id,
                departmentId: (await tx.department.findFirstOrThrow({ where: { venueId: ownVenue.id } })).id,
                name: 'Pastry',
                nameKey: 'pastry',
              },
            }),
          );
          response = await pending;
        });

        it('refuses the Owner with 409 and the role_limit_reached code', async () => {
          expect([response.status, await response.json()]).toEqual([409, { code: 'role_limit_reached' }]);
        });

        it('leaves the venue with 50 Roles', async () => {
          expect(await app.db.role.count({ where: { venueId: ownVenue.id } })).toBe(50);
        });
      });

      describe('when the Owner adds a 50th', () => {
        beforeEach(async () => {
          response = await app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name: 'Pastry' } });
        });

        it('responds with 201', () => {
          expect(response.status).toBe(201);
        });

        describe('when the Owner adds a 51st', () => {
          beforeEach(async () => {
            response = await app.request('POST', rolesPath(ownVenue.id), { as: OWNER, body: { name: 'Barista' } });
          });

          it('responds with 409 and the role_limit_reached code', async () => {
            expect(response.status).toBe(409);
            expect(await response.json()).toEqual({ code: 'role_limit_reached' });
          });

          it('leaves the venue with 50 Roles', async () => {
            expect(await app.db.role.count({ where: { venueId: ownVenue.id } })).toBe(50);
          });
        });
      });
    });
  });
});
