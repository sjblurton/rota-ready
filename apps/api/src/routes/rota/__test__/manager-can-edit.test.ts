import { departmentAccessLevel } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const NEXT_WEEK = '2026-01-12';

type TuesdayForArguments = { staffMemberId: string; roleId: string | null };

function tuesdayFor({ staffMemberId, roleId }: TuesdayForArguments) {
  return {
    staffMemberId,
    startsAt: '2026-01-13T09:00:00.000Z',
    endsAt: '2026-01-13T17:00:00.000Z',
    untilClose: false,
    roleId,
    notes: null,
  };
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

describe('when a Manager can edit the Kitchen and view the Bar', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let chefRole: { id: string };

  const rotaPath = (departmentId: string) => `/api/venues/${venueId}/departments/${departmentId}/rotas/${NEXT_WEEK}`;

  function asManager(method: Method, path: string, body?: object) {
    return app.request(method, path, { as: MANAGER, body });
  }

  function addChefsShift() {
    return asManager(
      'POST',
      `${rotaPath(kitchen.id)}/shifts`,
      tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    venueId = venue.id;
    await moveVenueToPreview(app.db, venueId);
    kitchen = await firstDepartmentOf(app.db, venueId);
    bar = await createDepartment(app.db, { venueId, name: 'Bar' });
    chefRole = await createRole(app.db, { venueId, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId, name: 'Pot Wash', departmentId: kitchen.id });
    await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
    chef = await createActiveStaffMember(app.db, venueId, {
      name: 'Priya Shah',
      role: 'Chef',
      email: 'priya@example.com',
      phone: '07700 900123',
    });
    await app.db.staffMember.update({ where: { id: chef.id }, data: { note: 'Prefers early starts' } });
    await createManagerFor(app.db, { userId: MANAGER.id, venueId });
    await giveDepartmentAccess(app.db, {
      userId: MANAGER.id,
      departmentId: kitchen.id,
      level: departmentAccessLevel.edit,
    });
    await giveDepartmentAccess(app.db, {
      userId: MANAGER.id,
      departmentId: bar.id,
      level: departmentAccessLevel.view,
    });
  });

  afterEach(() => app.close());

  describe('when a second Manager who can edit the Kitchen adds a Shift', () => {
    const SECOND = { id: '3c2b1a09-8f7e-4d6c-9b5a-4e3d2c1b0a98', email: 'second@example.com' };
    let response: Response;

    beforeEach(async () => {
      await createUser(app.db, SECOND);
      await createManagerFor(app.db, { userId: SECOND.id, venueId });
      await giveDepartmentAccess(app.db, {
        userId: SECOND.id,
        departmentId: kitchen.id,
        level: departmentAccessLevel.edit,
      });
      await addChefsShift();
      response = await app.request('POST', `${rotaPath(kitchen.id)}/shifts`, {
        as: SECOND,
        body: {
          ...tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
          startsAt: '2026-01-14T09:00:00.000Z',
          endsAt: '2026-01-14T17:00:00.000Z',
        },
      });
    });

    it('is accepted beside the first', () => {
      expect(response.status).toBe(201);
    });

    it('records each Manager as themselves', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany({ orderBy: { occurredAt: 'asc' } });
      expect(new Set(entries.map(({ userId }) => userId))).toEqual(new Set([MANAGER.id, SECOND.id]));
    });
  });

  describe('when the Manager saves a Shift that was saved since they opened it', () => {
    let response: Response;

    beforeEach(async () => {
      await addChefsShift();
      const { id } = await app.db.shift.findFirstOrThrow();
      const save = (endsAt: string) =>
        asManager('PATCH', `${rotaPath(kitchen.id)}/shifts/${id}`, {
          ...tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
          endsAt,
          version: 1,
        });
      await save('2026-01-13T18:00:00.000Z');
      response = await save('2026-01-13T19:00:00.000Z');
    });

    it('is refused as out of date', async () => {
      expect([response.status, await response.json()]).toMatchObject([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when the Manager adds a Kitchen Shift while the Chef works the Bar then', () => {
    let refusal: unknown;

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: bar.id });
      await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        startsAt: '2026-01-13T12:00:00.000Z',
        endsAt: '2026-01-13T18:00:00.000Z',
        untilClose: false,
        role: 'Bartender',
      });
      await app.db.departmentAccess.deleteMany({ where: { departmentId: bar.id } });
      refusal = await (await addChefsShift()).json();
    });

    it('names the Bar and the times, and nothing else', () => {
      expect(refusal).toEqual({
        code: 'shift_overlaps_other_department',
        otherDepartmentShift: {
          department: 'Bar',
          startsAt: '2026-01-13T12:00:00.000Z',
          endsAt: '2026-01-13T18:00:00.000Z',
          untilClose: false,
        },
      });
    });
  });
});
