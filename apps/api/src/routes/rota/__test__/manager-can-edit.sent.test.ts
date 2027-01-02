import { departmentAccessLevel, unavailableDays } from '@rota-ready/shared';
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

interface RotaDates {
  unavailable: { dates: { firstDate: string; note: string | null }[] };
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

describe('when a Manager can edit the Kitchen and view the Bar', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let bartender: { id: string };

  const rotaPath = (departmentId: string) => `/api/venues/${venueId}/departments/${departmentId}/rotas/${NEXT_WEEK}`;

  function asManager(method: Method, path: string, body?: object) {
    return app.request(method, path, { as: MANAGER, body });
  }

  async function managerReads<Body>(path: string) {
    return (await (await asManager('GET', path)).json()) as Body;
  }

  function addChefsDayOff() {
    const thursday = new Date('2026-01-15T00:00:00Z');
    return app.db.unavailableDate.create({
      data: { staffMemberId: chef.id, firstDate: thursday, lastDate: thursday, note: 'Hospital appointment' },
    });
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
    await createRole(app.db, { venueId, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId, name: 'Pot Wash', departmentId: kitchen.id });
    await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
    chef = await createActiveStaffMember(app.db, venueId, {
      name: 'Priya Shah',
      role: 'Chef',
      email: 'priya@example.com',
      phone: '07700 900123',
    });
    await app.db.staffMember.update({ where: { id: chef.id }, data: { note: 'Prefers early starts' } });
    bartender = await createActiveStaffMember(app.db, venueId, {
      name: 'Tom Okafor',
      role: 'Bartender',
      email: null,
      phone: '07700 900456',
    });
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

  describe('when the Bartender is Unavailable', () => {
    let rota: { unavailable: { dates: unknown[]; everyWeek: unknown[] }; closes: { departmentId: string }[] };

    beforeEach(async () => {
      await app.db.unavailableDate.create({
        data: {
          staffMemberId: bartender.id,
          firstDate: new Date('2026-01-13T00:00:00Z'),
          lastDate: new Date('2026-01-13T00:00:00Z'),
          note: 'Hospital appointment',
        },
      });
      await app.db.unavailableEveryWeek.create({ data: { staffMemberId: bartender.id, days: unavailableDays.monday } });
      rota = await managerReads(rotaPath(kitchen.id));
    });

    it("leaves the dates out of the Manager's Kitchen Rota", () => {
      expect(rota.unavailable.dates).toEqual([]);
    });

    it('leaves out what repeats every week', () => {
      expect(rota.unavailable.everyWeek).toEqual([]);
    });

    it("leaves out the Bar's closing times", () => {
      expect(rota.closes.map(({ departmentId }) => departmentId)).toEqual([kitchen.id]);
    });
  });

  describe('when the Manager reads the Rota of a Week with a noted day off for the Chef', () => {
    let rota: RotaDates;

    beforeEach(async () => {
      await addChefsDayOff();
      rota = await managerReads(rotaPath(kitchen.id));
    });

    it('sends the date without its note', () => {
      expect(rota.unavailable.dates).toMatchObject([{ firstDate: '2026-01-15', note: null }]);
    });
  });

  describe('when the Manager copies into a Week with a noted day off for the Chef', () => {
    let copied: { rota: RotaDates };

    beforeEach(async () => {
      await addChefsDayOff();
      const rota = await createRotaFor(app.db, { venueId, weekStart: '2026-01-05', departmentId: kitchen.id });
      await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        startsAt: '2026-01-06T09:00:00.000Z',
        endsAt: '2026-01-06T17:00:00.000Z',
        untilClose: false,
        role: 'Chef',
      });
      copied = (await (await asManager('POST', `${rotaPath(kitchen.id)}/copy-last-week`)).json()) as typeof copied;
    });

    it('sends the date without its note', () => {
      expect(copied.rota.unavailable.dates).toMatchObject([{ firstDate: '2026-01-15', note: null }]);
    });
  });

  describe('when the Manager reads the Staff Members', () => {
    let listed: unknown;

    beforeEach(async () => {
      listed = await managerReads(`/api/venues/${venueId}/staff-members`);
    });

    it('lists those of the Kitchen alone', () => {
      expect(listed).toMatchObject([{ name: 'Priya Shah' }]);
    });

    it('sends no email', () => {
      expect(listed).toMatchObject([{ email: null }]);
    });

    it('sends no phone number', () => {
      expect(listed).toMatchObject([{ phone: null }]);
    });

    it('sends no note', () => {
      expect(listed).toMatchObject([{ note: null }]);
    });
  });

  describe('when the Manager reads the Roles', () => {
    let roles: { name: string }[];

    beforeEach(async () => {
      roles = await managerReads(`/api/venues/${venueId}/roles`);
    });

    it('lists those of the Kitchen alone', () => {
      expect(roles.map(({ name }) => name)).toEqual(['Chef', 'Pot Wash']);
    });
  });

  describe('when the Manager reads the Departments', () => {
    let departments: unknown;

    beforeEach(async () => {
      departments = await managerReads(`/api/venues/${venueId}/departments`);
    });

    it('says which of them they can edit', () => {
      expect(departments).toMatchObject([
        { name: 'Kitchen', canEdit: true },
        { name: 'Bar', canEdit: false },
      ]);
    });
  });
});
