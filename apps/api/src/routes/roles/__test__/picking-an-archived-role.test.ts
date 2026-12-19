import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const THIS_WEEK = '2026-01-05';
const NEXT_WEEK = '2026-01-12';

describe('picking a Role after it is archived', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let bar: { id: string; departmentId: string };
  let sam: { id: string };
  let barShift: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    bar = await createRole(app.db, { venueId: venue.id, name: 'Bar' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: THIS_WEEK });
    barShift = await createShift(app.db, {
      rota,
      staffMemberId: sam.id,
      startsAt: '2026-01-06T17:00:00.000Z',
      endsAt: '2026-01-06T23:00:00.000Z',
      role: 'Bar',
    });
    await app.request('POST', `/api/venues/${venue.id}/roles/${bar.id}/archive`, { as: OWNER });
  });

  afterEach(() => app.close());

  async function shiftRolesIn(weekStart: string) {
    const rota = await app.request('GET', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${weekStart}`, {
      as: OWNER,
    });
    const { shifts } = (await rota.json()) as { shifts: { role: string }[] };
    return shifts.map(({ role }) => role);
  }

  describe('when the Owner adds a Shift with it', () => {
    beforeEach(async () => {
      response = await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${NEXT_WEEK}/shifts`, {
        as: OWNER,
        body: {
          staffMemberId: sam.id,
          startsAt: '2026-01-13T17:00:00.000Z',
          endsAt: '2026-01-13T23:00:00.000Z',
          roleId: bar.id,
        },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner changes the times of a Shift that already has it', () => {
    beforeEach(async () => {
      response = await app.request(
        'PATCH',
        `${await firstDepartmentPath(app.db, venue.id)}/rotas/${THIS_WEEK}/shifts/${barShift.id}`,
        {
          as: OWNER,
          body: {
            staffMemberId: sam.id,
            startsAt: '2026-01-06T18:00:00.000Z',
            endsAt: '2026-01-06T23:00:00.000Z',
            roleId: bar.id,
          },
        },
      );
    });

    it('responds with 200 and keeps the Role on the Shift', async () => {
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ roleId: bar.id, role: 'Bar' });
    });
  });

  describe("when the Owner makes it Sam's usual Role", () => {
    beforeEach(async () => {
      response = await app.request('PUT', `/api/venues/${venue.id}/staff-members/${sam.id}/roles`, {
        as: OWNER,
        body: { roleIds: [bar.id], usualRoleId: bar.id },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner adds a Staff Member with it as their usual Role', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/venues/${venue.id}/staff-members`, {
        as: OWNER,
        body: { name: 'Jo Bloggs', roleId: bar.id, email: 'jo@example.com', phone: '' },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner copies the Week with its Shift into next Week', () => {
    beforeEach(async () => {
      response = await app.request(
        'POST',
        `${await firstDepartmentPath(app.db, venue.id)}/rotas/${NEXT_WEEK}/copy-last-week`,
        {
          as: OWNER,
        },
      );
    });

    it("gives the copy Sam's usual Role", async () => {
      expect(await shiftRolesIn(NEXT_WEEK)).toEqual(['Kitchen']);
    });

    it('keeps the archived Role on the original Shift', async () => {
      expect(await shiftRolesIn(THIS_WEEK)).toEqual(['Bar']);
    });
  });

  describe('when the Owner adds a Role with its name', () => {
    beforeEach(async () => {
      response = await app.request('POST', `/api/venues/${venue.id}/roles`, { as: OWNER, body: { name: 'BAR' } });
    });

    it('responds with 201 and brings the archived Role back under the new spelling', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        { id: bar.id, name: 'BAR', departmentId: bar.departmentId },
      ]);
    });

    it('lists it again', async () => {
      const roles = await app.request('GET', `/api/venues/${venue.id}/roles`, { as: OWNER });
      expect(((await roles.json()) as { name: string }[]).map(({ name }) => name)).toEqual(['BAR', 'Kitchen']);
    });
  });

  describe('when the Venue has 49 Roles that are not archived', () => {
    beforeEach(async () => {
      for (let number = 1; number <= 48; number++) {
        await createRole(app.db, { venueId: venue.id, name: `Role ${number}` });
      }
      response = await app.request('POST', `/api/venues/${venue.id}/roles`, { as: OWNER, body: { name: 'Pastry' } });
    });

    it('adds a 50th, because the archived Role does not count', () => {
      expect(response.status).toBe(201);
    });
  });
});
